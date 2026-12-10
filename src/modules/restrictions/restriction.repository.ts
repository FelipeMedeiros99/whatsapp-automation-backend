import { Restrictions } from "@prisma/client";
import prisma from "../../config/prisma.js";

export async function updateRestriction(
  id: number,
  data: Partial<Restrictions>,
) {
  return await prisma.restrictions.update({
    where: { id },
    data,
  });
}

export async function getAllRestrictions() {
  return await prisma.restrictions.findMany();
}

export async function getRestrictionByTitle(title: string) {
  return await prisma.restrictions.findFirst({
    where: {
      title,
    },
  });
}
