import { CategoryMessages } from "@prisma/client";
import prisma from "../../config/prisma.js";

export async function findAllDefaultMessages() {
  return await prisma.defaultMessages.findMany();
}

export async function findDefaultMessagesByKey(key: CategoryMessages | string) {
  return await prisma.defaultMessages.findMany({
    where: { key: key as CategoryMessages },
  });
}

export async function updateDefaultMessage(id: number, text: string) {
  return await prisma.defaultMessages.update({
    where: { id },
    data: { text },
  });
}

export async function createDefaultMessage(
  text: string,
  key: CategoryMessages = "FINISH_RESERV",
) {
  return await prisma.defaultMessages.create({
    data: { text, key },
  });
}

export async function deleteDefaultMessage(id: number) {
  await prisma.defaultMessages.delete({
    where: { id },
  });
}
