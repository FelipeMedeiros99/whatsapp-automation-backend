import { Request, Response } from "express";
import {
  deleteNumber as deleteNum,
  getUsers as getAllUsers,
  toggleActiveIAResponse as updateActiveIAResponse,
} from "./contact.repository.js";

export async function getUsers(req: Request, res: Response) {
  try {
    const users = await getAllUsers();
    res.status(200).send(users);
  } catch (e) {
    throw { message: "Erro ao buscar usuários", statusCode: 500, error: e };
  }
}

export async function toggleActiveIAResponse(req: Request, res: Response) {
  try {
    const number = req.params.number;

    if (!number) throw { message: "Número é obrigatório", statuscode: 400 };
    await updateActiveIAResponse(number);
    return;
  } catch (e) {
    throw { message: "Erro ao buscar restrição", statusCode: 500, error: e };
  }
}

export async function deleteUser(req: Request, res: Response) {
  try {
    const number = req.params.number;
    if (!number) throw { message: "Número é obrigatório", statuscode: 400 };
    await deleteNum(number);
    return;
  } catch (e) {}
}
