import { Request, Response } from "express";
import service2 from "../whatsapp/whatsapp.service.js";

export async function connect(req: Request, res: Response) {
  try {
    const result = await service2.getQrCode();
    const snapshot = service2.getSnapshot();
    const payload = {
      ...snapshot,
      state: result.state,
      qrCode: result.qrCode,
    };

    if (result.state === "error") {
      res.status(503).json(payload);
      return;
    }

    if (result.state === "connected") {
      res.status(200).json(payload);
      return;
    }

    if (result.state === "waiting_qr" && result.qrCode) {
      res.status(200).json(payload);
      return;
    }

    // Ainda inicializando/gerando o QR: 202 permite o frontend diferenciar
    // "aguarde" de "falhou" sem tratar como erro.
    res.status(202).json(payload);
    return;
  } catch (e) {
    throw { message: "Erro ao se conectar", statusCode: 500, error: e };
  }
}

export async function getStatus(req: Request, res: Response) {
  try {
    res.status(200).json(service2.getSnapshot());
    return;
  } catch (e) {
    throw { message: "Erro ao buscar status", statusCode: 500, error: e };
  }
}

export async function getDiagnostics(req: Request, res: Response) {
  try {
    res.status(200).json(await service2.getDiagnostics());
    return;
  } catch (e) {
    throw { message: "Erro ao gerar diagnóstico", statusCode: 500, error: e };
  }
}

export async function disconnectClient(req: Request, res: Response) {
  try {
    res.status(200).json(await service2.destroyClient());
    return;
  } catch (e) {
    throw {
      message: "Erro ao desconectar whatsapp",
      statusCode: 500,
      error: e,
    };
  }
}
