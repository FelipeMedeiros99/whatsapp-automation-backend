import { BotRules } from "@prisma/client";
import prisma from "../../config/prisma.js";

export async function createBotRuleRepository(data: {
  title: string;
  description?: string;
  rule?: string;
}) {
  return await prisma.botRules.create({
    data,
  });
}

export async function getAllBotRulesRepository() {
  return await prisma.botRules.findMany({
    orderBy: { id: "asc" },
  });
}

export async function getBotRuleByIdRepository(id: number) {
  return await prisma.botRules.findUnique({
    where: { id },
  });
}

export async function updateBotRuleRepository(
  id: number,
  data: Partial<BotRules>,
) {
  return await prisma.botRules.update({
    where: { id },
    data,
  });
}

export async function deleteBotRuleRepository(id: number) {
  return await prisma.botRules.delete({
    where: { id },
  });
}

/** Metadados usados pelo roteador da IA. */
export async function getBotRuleCatalog() {
  return await prisma.botRules.findMany({
    select: { id: true, title: true, description: true },
  });
}

/** Conteúdo completo das regras selecionadas pelo roteador. */
export async function getBotRulesByIds(ids: number[]) {
  return await prisma.botRules.findMany({
    where: { id: { in: ids } },
  });
}
