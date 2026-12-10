import { User } from "@prisma/client";
import prisma from "../../config/prisma.js";

export async function getUsers() {
  const users = await prisma.user.findMany({
    orderBy: {
      timestamp: "desc",
    },
  });

  return users.map((user) => ({
    ...user,
    timestamp: String(user.timestamp),
  }));
}

export async function toggleActiveIAResponse(number: string) {
  const user = await prisma.user.findUnique({
    where: { number },
  });

  if (!user) {
    throw new Error("Usuário não encontrado");
  }

  await prisma.user.update({
    where: { number },
    data: { isBotStoped: !user.isBotStoped },
  });

  return await prisma.user.findMany();
}

export async function deleteNumber(number: string) {
  const user = await prisma.user.findUnique({
    where: { number },
  });

  if (!user) {
    throw new Error("Usuário não encontrado");
  }

  await prisma.user.delete({
    where: { number },
  });

  return await prisma.user.findMany();
}

export async function createUser(data: User) {
  let updateData: { timestamp: bigint; name?: string } = {
    timestamp: data.timestamp,
  };

  if (data.name) updateData.name = data.name;

  try {
    return await prisma.user.upsert({
      where: {
        number: data.number,
      },
      update: updateData,
      create: data,
    });
  } catch (e) {
    console.error("Erro ao criar user: ", e);
  }
}

export async function updateUser(number: string, data: Partial<User>) {
  try {
    return await prisma.user.update({
      where: {
        number,
      },
      data,
    });
  } catch (e) {
    console.error("Erro ao atualizar user: ", e);
  }
}
