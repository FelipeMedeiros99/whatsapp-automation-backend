import { Request, Response } from "express";
import {
  createBotRuleRepository,
  deleteBotRuleRepository,
  getAllBotRulesRepository,
  getBotRuleByIdRepository,
  updateBotRuleRepository,
} from "./bot-rule.repository.js";

export async function createBotRule(req: Request, res: Response) {
  try {
    const data = req.body;

    if (!data || !data.title)
      throw { message: "O título é obrigatório", statuscode: 400 };

    const newRule = await createBotRuleRepository(data);
    res.send(newRule).status(200);
    return;
  } catch (e) {
    throw { message: "Erro ao criar regra do bot", statusCode: 500, error: e };
  }
}

export async function getBotRules(req: Request, res: Response) {
  try {
    const rules = await getAllBotRulesRepository();
    res.send(rules).status(200);
    return;
  } catch (e) {
    throw {
      message: "Erro ao buscar regras do bot",
      statusCode: 500,
      error: e,
    };
  }
}

export async function getBotRuleById(req: Request, res: Response) {
  try {
    const id = req.params.id;

    if (!id) throw { message: "Id é obrigatório", statuscode: 400 };

    const rule = await getBotRuleByIdRepository(Number(id));
    res.send(rule).status(200);
    return;
  } catch (e) {
    throw { message: "Erro ao buscar regra", statusCode: 500, error: e };
  }
}

export async function updateBotRule(req: Request, res: Response) {
  try {
    const id = req.params.id;
    const data = req.body;

    if (!id || !data)
      throw { message: "Id e data são obrigatórios", statuscode: 400 };

    const updatedRule = await updateBotRuleRepository(Number(id), data);
    res.send(updatedRule).status(200);
    return;
  } catch (e) {
    throw { message: "Erro ao atualizar regra", statusCode: 500, error: e };
  }
}

export async function deleteBotRule(req: Request, res: Response) {
  try {
    const id = req.params.id;

    if (!id) throw { message: "Id é obrigatório", statuscode: 400 };

    await deleteBotRuleRepository(Number(id));
    return;
  } catch (e) {
    throw { message: "Erro ao deletar regra", statusCode: 500, error: e };
  }
}
