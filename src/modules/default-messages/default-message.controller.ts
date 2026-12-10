import { Request, Response } from "express";
import {
  createDefaultMessage,
  deleteDefaultMessage as deleteDefaultMessageRepository,
  findAllDefaultMessages,
  updateDefaultMessage,
} from "./default-message.repository.js";

export async function getDefaultMessages(req: Request, res: Response) {
  try {
    const defaultMessages = await findAllDefaultMessages();
    res.send(defaultMessages).status(200);
    return;
  } catch (e) {
    throw { message: "Erro ao buscar restrição", statusCode: 500, error: e };
  }
}

export async function updateMessages(req: Request, res: Response) {
  try {
    const id = +req.params.id;
    const data = req;

    if (!id || !data || !data.body)
      throw { message: "Id e message são obrigatórios", statuscode: 400 };

    const message = await updateDefaultMessage(id, data.body.message);
    res.send(message).status(200);
    return;
  } catch (e) {
    throw {
      message: "Erro ao atualizar mensagem padrão",
      statusCode: 500,
      error: e,
    };
  }
}

export async function addDefaultMessage(req: Request, res: Response) {
  try {
    const { message } = req.body;

    if (!message) {
      return res
        .status(400)
        .json({ message: "O texto da mensagem é obrigatório" });
    }

    const newMessage = await createDefaultMessage(message);
    return res.status(201).json(newMessage);
  } catch (e) {
    throw { message: "Erro ao criar mensagem padrão", statusCode: 500, error: e };
  }
}

export async function deleteDefaultMessage(req: Request, res: Response) {
  try {
    const id = +req.params.id;

    if (!id) {
      return res.status(400).json({ message: "ID inválido ou não fornecido" });
    }

    await deleteDefaultMessageRepository(id);
    return res.status(200).json({ message: "Mensagem removida com sucesso" });
  } catch (e) {
    throw {
      message: "Erro ao deletar mensagem padrão",
      statusCode: 500,
      error: e,
    };
  }
}
