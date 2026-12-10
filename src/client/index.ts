import { create, Whatsapp } from "@wppconnect-team/wppconnect";
import replyMessage from "./replyMessage.js";
import path from "path";
import os from "os";
import { existsSync, lstatSync, readFileSync, readlinkSync, rmSync } from "fs";
import { clearDb, reactiveBot } from "../tools/timeoutFunctions.js";
import prisma from "../config/index.js";

export type ConnectionState =
  | "starting"
  | "waiting_qr"
  | "connected"
  | "error"
  | "disconnected";

export interface ConnectionErrorInfo {
  code: string;
  message: string;
  hint: string;
  detail: string | null;
  at: string;
}

export interface ConnectionSnapshot {
  state: ConnectionState;
  status: string;
  statusLabel: string;
  isLoged: boolean;
  qrAvailable: boolean;
  qrGeneratedAt: string | null;
  startedAt: string;
  lastStatusAt: string;
  uptimeSeconds: number;
  attempts: number;
  initializing: boolean;
  session: string;
  lastError: ConnectionErrorInfo | null;
  environment: {
    docker: boolean;
    chromiumPath: string | null;
    geminiConfigured: boolean;
    deepseekConfigured: boolean;
    nodeVersion: string;
    baseUrl: string | null;
    wppconnectVersion: string | null;
    waJsVersion: string | null;
  };
  profile: {
    profileDir: string;
    lockPresent: boolean;
    tokensPresent: boolean;
  };
}

export interface Diagnostics {
  generatedAt: string;
  uptimeSeconds: number;
  nodeVersion: string;
  platform: string;
  pid: number;
  environment: {
    nodeEnv: string | null;
    baseUrl: string | null;
    databaseUrl: string | null;
    docker: boolean;
    chromiumPath: string | null;
    geminiConfigured: boolean;
    deepseekConfigured: boolean;
    wppconnectVersion: string | null;
    waJsVersion: string | null;
  };
  profile: {
    profileDir: string;
    lockPresent: boolean;
    tokensPresent: boolean;
  };
  database: {
    ok: boolean;
    error: string | null;
  };
  connection: ConnectionSnapshot;
}

const STATUS_LABELS: Record<string, string> = {
  initializing: "Inicializando serviço",
  starting: "Iniciando navegador",
  waiting_scan: "Aguardando leitura do QR Code",
  notLogged: "WhatsApp não conectado",
  qrReadSuccess: "QR Code lido, confirmando sessão",
  qrReadError: "Falha ao ler o QR Code",
  isLogged: "WhatsApp autenticado",
  inChat: "Conectado e pronto",
  browserClose: "Navegador fechado",
  serverClose: "Conexão com o WhatsApp encerrada",
  autocloseCalled: "Sessão encerrada automaticamente",
  disconnectedMobile: "Desconectado pelo celular",
  disconnected: "Desconectado manualmente",
  error: "Erro na conexão",
};

const ERROR_LIBRARY: Record<string, { message: string; hint: string }> = {
  PROFILE_LOCKED: {
    message: "O perfil do Chromium está travado por outra execução.",
    hint:
      "O backend remove locks obsoletos automaticamente ao reiniciar. " +
      "Se persistir, recrie o volume de tokens (docker compose down -v) ou aguarde o processo antigo terminar.",
  },
  BROWSER_LAUNCH_FAILED: {
    message: "O Chromium não conseguiu iniciar.",
    hint:
      "Verifique os logs do backend, a memória disponível, o tamanho de /dev/shm e a variável PUPPETEER_EXECUTABLE_PATH.",
  },
  DISPLAY_UNAVAILABLE: {
    message: "O Chromium tentou abrir uma interface gráfica.",
    hint:
      "Confirme que o modo headless está ativo e que o Chromium da imagem é compatível com o Puppeteer.",
  },
  QR_READ_ERROR: {
    message: "O QR Code não pôde ser lido.",
    hint: "Atualize o QR Code e tente escanear novamente pelo WhatsApp do celular.",
  },
  BROWSER_CLOSED: {
    message: "O navegador do WhatsApp foi encerrado.",
    hint: "Clique em \"Tentar novamente\" para reiniciar a conexão.",
  },
  DISCONNECTED_MOBILE: {
    message: "O WhatsApp foi desconectado pelo celular.",
    hint: "Abra o WhatsApp no celular, vá em Dispositivos conectados e leia um novo QR Code.",
  },
  AUTO_CLOSE: {
    message: "A sessão foi encerrada automaticamente.",
    hint: "Clique em \"Tentar novamente\" para gerar uma nova conexão.",
  },
  UNKNOWN: {
    message: "Ocorreu um erro inesperado na conexão com o WhatsApp.",
    hint: "Abra os detalhes técnicos, copie o diagnóstico e verifique os logs do backend.",
  },
};

function readPackageVersion(packageName: string): string | null {
  try {
    const packageJsonPath = path.join(
      process.cwd(),
      "node_modules",
      ...packageName.split("/"),
      "package.json",
    );
    const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8")) as {
      version?: string;
    };
    return packageJson.version ?? null;
  } catch {
    return null;
  }
}

function toIso(): string {
  return new Date().toISOString();
}

/**
 * Verifica a existência de um caminho SEM seguir symlinks.
 * O SingletonLock do Chromium é um symlink para "hostname-pid" (um alvo que
 * não existe como arquivo), então `existsSync` retornaria false.
 */
function pathExistsNoFollow(targetPath: string): boolean {
  try {
    lstatSync(targetPath);
    return true;
  } catch {
    return false;
  }
}

function truncate(value: unknown, maxLength = 2000): string {
  const text = value instanceof Error
    ? `${value.name}: ${value.message}`
    : typeof value === "string"
      ? value
      : JSON.stringify(value);
  if (!text) return "";
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

function mapInitializationError(error: unknown): ConnectionErrorInfo {
  const detail = truncate(error) || "Erro sem detalhes";
  let code = "BROWSER_LAUNCH_FAILED";

  if (/profile appears to be in use|SingletonLock|ProcessSingleton/i.test(detail)) {
    code = "PROFILE_LOCKED";
  } else if (/Can't open display|Missing X server|DISPLAY/i.test(detail)) {
    code = "DISPLAY_UNAVAILABLE";
  } else if (/timed? ?out|timeout/i.test(detail)) {
    code = "UNKNOWN";
  }

  const meta = ERROR_LIBRARY[code] ?? ERROR_LIBRARY.UNKNOWN;
  return { code, message: meta.message, hint: meta.hint, detail, at: toIso() };
}

class WhatsappService2 {
  private client: Whatsapp | null = null;
  private qrCode: string | null = null;
  private isLoged = false;
  private status = "initializing";
  private readonly sessionName = "greeHotel";
  private readonly startedAt = toIso();
  private lastStatusAt = toIso();
  private lastError: ConnectionErrorInfo | null = null;
  private qrGeneratedAt: string | null = null;
  private attempts = 0;
  private initializing = false;
  private shuttingDown = false;
  /**
   * Evita reportar "desconectado pelo celular" quando o wppconnect emite esse
   * status ao tentar restaurar um perfil que nunca chegou a ser pareado.
   */
  private wasLogged = false;

  constructor() {
    this.initialize();
    clearDb();
    reactiveBot();
  }

  private get profileDir(): string {
    return path.resolve("tokens", this.sessionName);
  }

  private getState(): ConnectionState {
    if (this.isLoged) return "connected";
    if (this.status === "error") return "error";
    if (this.status === "disconnected") return "disconnected";
    if (this.qrCode) return "waiting_qr";
    return "starting";
  }

  private updateStatus(next: string): void {
    if (this.status !== next) {
      console.log(`[whatsapp] status: ${this.status} -> ${next}`);
    }
    this.status = next;
    this.lastStatusAt = toIso();
  }

  private setError(code: string, detail: string | null = null): void {
    const meta = ERROR_LIBRARY[code] ?? ERROR_LIBRARY.UNKNOWN;
    this.status = "error";
    this.lastStatusAt = toIso();
    this.lastError = {
      code,
      message: meta.message,
      hint: meta.hint,
      detail,
      at: toIso(),
    };
    console.error(`[whatsapp] erro de conexão (${code}): ${this.lastError.message}`);
  }

  /**
   * Remove locks de perfil deixados por um Chromium morto (muito comum após
   * restart do container ou do `tsx watch`). Só remove quando o PID dono do
   * lock não está mais vivo neste container.
   */
  private cleanStaleProfileLock(): void {
    const lockPath = path.join(this.profileDir, "SingletonLock");
    if (!pathExistsNoFollow(lockPath)) return;

    let target = "";
    try {
      target = readlinkSync(lockPath);
    } catch {
      target = "";
    }

    const separator = target.lastIndexOf("-");
    const host = separator > 0 ? target.slice(0, separator) : "";
    const pid = Number(target.slice(separator + 1));
    const sameHost = host === os.hostname();
    const pidAlive = sameHost && Number.isInteger(pid) && existsSync(`/proc/${pid}`);

    if (pidAlive) {
      console.warn(
        `[whatsapp] perfil ainda em uso pelo PID ${pid}; mantendo o lock (${target}).`,
      );
      return;
    }

    for (const file of ["SingletonLock", "SingletonSocket", "SingletonCookie"]) {
      try {
        rmSync(path.join(this.profileDir, file), { force: true });
      } catch (error) {
        console.error(`[whatsapp] falha ao remover ${file}:`, error);
      }
    }
    console.log(
      `[whatsapp] lock de perfil obsoleto removido (${target || "sem alvo"}).`,
    );
  }

  /**
   * Inicia o Chromium em background. Retorna imediatamente: a geração do QR e
   * o login acontecem de forma assíncrona e são acompanhados via /status.
   */
  async initialize(): Promise<void> {
    if (this.initializing || this.isLoged) return;

    this.initializing = true;
    this.attempts += 1;
    this.qrCode = null;
    this.qrGeneratedAt = null;
    this.lastError = null;
    this.updateStatus("starting");
    this.cleanStaleProfileLock();

    console.log(`[whatsapp] inicializando (tentativa ${this.attempts})...`);

    const containerBrowserConfig = process.env.PUPPETEER_EXECUTABLE_PATH
      ? {
          useChrome: false,
          browserArgs: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
            "--disable-gpu",
            "--disable-extensions",
            "--no-first-run",
          ],
          puppeteerOptions: {
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
          },
        }
      : {};

    create({
      session: this.sessionName,
      autoClose: 600000, // impede que o bot feche em 60s ou 180s
      disableWelcome: true,
      tokenStore: "file",
      waitForLogin: true,
      ...containerBrowserConfig,
      catchQR: (base64Qrimg) => {
        this.qrCode = base64Qrimg;
        this.qrGeneratedAt = toIso();
        this.lastError = null;
        this.wasLogged = false;
        this.updateStatus("waiting_scan");
        console.log("[whatsapp] QR Code disponível para leitura.");
      },
      statusFind: (statusSession) => {
        this.updateStatus(statusSession);

        switch (statusSession) {
          case "isLogged":
          case "inChat":
            this.isLoged = true;
            this.wasLogged = true;
            this.qrCode = null;
            this.qrGeneratedAt = null;
            this.lastError = null;
            console.log("[whatsapp] sessão autenticada.");
            break;

          case "qrReadSuccess":
            this.isLoged = false;
            this.qrCode = null;
            break;

          case "qrReadError":
            this.isLoged = false;
            this.qrCode = null;
            this.setError("QR_READ_ERROR");
            break;

          case "browserClose":
            this.isLoged = false;
            this.qrCode = null;
            this.setError("BROWSER_CLOSED", "O navegador foi fechado.");
            break;

          case "serverClose":
            this.isLoged = false;
            this.qrCode = null;
            this.setError(
              "BROWSER_CLOSED",
              "A conexão com o servidor do WhatsApp foi encerrada.",
            );
            break;

          case "disconnectedMobile":
            this.isLoged = false;
            this.qrCode = null;
            if (this.wasLogged) {
              this.setError(
                "DISCONNECTED_MOBILE",
                "Sessão encerrada a partir do celular.",
              );
            }
            break;

          case "autocloseCalled":
            this.isLoged = false;
            this.qrCode = null;
            this.setError("AUTO_CLOSE", "AutoClose executado.");
            break;

          default:
            this.isLoged = false;
        }
      },
      logQR: false,
    })
      .then((client) => {
        this.client = client;
        this.isLoged = true;
        this.qrCode = null;
        this.qrGeneratedAt = null;
        this.lastError = null;
        this.updateStatus("inChat");
        console.log("[whatsapp] cliente conectado.");
        this.start(client);
      })
      .catch((error) => {
        this.client = null;
        this.isLoged = false;
        this.qrCode = null;
        this.qrGeneratedAt = null;
        this.status = "error";
        this.lastError = mapInitializationError(error);
        this.lastStatusAt = toIso();
        console.error(
          `[whatsapp] falha ao inicializar (${this.lastError.code}):`,
          error,
        );
      })
      .finally(() => {
        this.initializing = false;
      });
  }

  async getQrCode(): Promise<{
    state: ConnectionState;
    qrCode: string | null;
  }> {
    const shouldRetry =
      !this.initializing &&
      ["error", "qrReadError", "browserClose", "serverClose", "disconnected"].includes(
        this.status,
      );

    if (shouldRetry) {
      await this.initialize();
    }

    return { state: this.getState(), qrCode: this.qrCode };
  }

  async destroyClient(): Promise<ConnectionSnapshot> {
    if (this.client) {
      try {
        await this.client.close();
      } catch (error) {
        console.error("[whatsapp] erro ao fechar o cliente:", error);
      }
    }

    this.client = null;
    this.qrCode = null;
    this.qrGeneratedAt = null;
    this.isLoged = false;
    this.wasLogged = false;
    this.lastError = null;
    this.updateStatus("disconnected");

    rmSync(this.profileDir, { recursive: true, force: true });
    console.log("[whatsapp] cliente desconectado e tokens removidos.");

    return this.getSnapshot();
  }

  getSnapshot(): ConnectionSnapshot {
    return {
      state: this.getState(),
      status: this.status,
      statusLabel: STATUS_LABELS[this.status] ?? this.status,
      isLoged: this.isLoged,
      qrAvailable: Boolean(this.qrCode),
      qrGeneratedAt: this.qrGeneratedAt,
      startedAt: this.startedAt,
      lastStatusAt: this.lastStatusAt,
      uptimeSeconds: Math.max(
        0,
        Math.floor((Date.now() - Date.parse(this.startedAt)) / 1000),
      ),
      attempts: this.attempts,
      initializing: this.initializing,
      session: this.sessionName,
      lastError: this.lastError,
      environment: {
        docker: Boolean(process.env.PUPPETEER_EXECUTABLE_PATH),
        chromiumPath: process.env.PUPPETEER_EXECUTABLE_PATH ?? null,
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
        deepseekConfigured: Boolean(process.env.DEEPSEEK_API_KEY),
        nodeVersion: process.version,
        baseUrl: process.env.BASE_URL ?? null,
        wppconnectVersion: readPackageVersion("@wppconnect-team/wppconnect"),
        waJsVersion: readPackageVersion("@wppconnect/wa-js"),
      },
      profile: {
        profileDir: this.profileDir,
        lockPresent: pathExistsNoFollow(
          path.join(this.profileDir, "SingletonLock"),
        ),
        tokensPresent: existsSync(this.profileDir),
      },
    };
  }

  async getDiagnostics(): Promise<Diagnostics> {
    const snapshot = this.getSnapshot();
    const database: { ok: boolean; error: string | null } = {
      ok: false,
      error: null,
    };

    try {
      await prisma.$queryRaw`SELECT 1`;
      database.ok = true;
    } catch (error) {
      database.error = truncate(error);
    }

    return {
      generatedAt: toIso(),
      uptimeSeconds: snapshot.uptimeSeconds,
      nodeVersion: process.version,
      platform: `${process.platform}-${process.arch}`,
      pid: process.pid,
      environment: {
        nodeEnv: process.env.NODE_ENV ?? null,
        baseUrl: process.env.BASE_URL ?? null,
        databaseUrl: process.env.DATABASE_URL ?? null,
        docker: snapshot.environment.docker,
        chromiumPath: snapshot.environment.chromiumPath,
        geminiConfigured: snapshot.environment.geminiConfigured,
        deepseekConfigured: snapshot.environment.deepseekConfigured,
        wppconnectVersion: snapshot.environment.wppconnectVersion,
        waJsVersion: snapshot.environment.waJsVersion,
      },
      profile: snapshot.profile,
      database,
      connection: snapshot,
    };
  }

  async shutdown(signal: string): Promise<void> {
    if (this.shuttingDown) return;
    this.shuttingDown = true;

    console.log(`[whatsapp] encerrando processo (${signal})...`);
    try {
      await this.client?.close();
    } catch (error) {
      console.error("[whatsapp] erro ao fechar o navegador no shutdown:", error);
    }
    this.client = null;
  }

  async start(client: Whatsapp | null): Promise<void> {
    if (!client) return;

    client.onAnyMessage(async (message) => {
      await replyMessage(message, client);
    });
  }
}

const service2 = new WhatsappService2();

function shutdown(signal: NodeJS.Signals): void {
  void service2.shutdown(signal).finally(() => process.exit(0));
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);

export default service2;
