import prisma from "../config/prisma.js";

const oneHour = 60 * 60; // tempo em segundos (padrão WhatsApp)

export function startBotReactivationJob() {
  setInterval(async () => {
    const currentDateInSeconds = Math.floor(Date.now() / 1000);
    const defaultTime = oneHour * 2;

    await prisma.user.updateMany({
      where: {
        timestamp: {
          lt: BigInt(currentDateInSeconds - defaultTime),
        },
      },
      data: {
        isBotStoped: false,
      },
    });
  }, 1000 * 60 * 30);
}
