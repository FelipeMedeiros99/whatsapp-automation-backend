import prisma from "../config/prisma.js";

const oneHour = 60 * 60; // tempo em segundos (padrão WhatsApp)
const oneDay = oneHour * 24;

export function startDatabaseCleanupJob() {
  setInterval(async () => {
    try {
      const dbCleanupDays = await prisma.restrictions.findUnique({
        where: { title: "dbCleanupDays" },
      });
      const qtDays = Number(dbCleanupDays?.restrictionNumber) || 30;
      const currentTime = Math.floor(Date.now() / 1000);
      const comparationTime = currentTime - qtDays * oneDay;

      await prisma.user.deleteMany({
        where: {
          timestamp: {
            lt: BigInt(comparationTime),
          },
        },
      });
    } catch (e) {
      console.error("Erro ao limpar banco: ", e);
    }
  }, (1000 * 60 * 60) / 2);
}
