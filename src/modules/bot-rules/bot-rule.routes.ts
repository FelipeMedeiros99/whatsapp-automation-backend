import { Router } from "express";
import {
  createBotRule,
  deleteBotRule,
  getBotRuleById,
  getBotRules,
  updateBotRule,
} from "./bot-rule.controller.js";

const botRuleRoutes = Router();

botRuleRoutes.post("/bot-rules/", createBotRule);
botRuleRoutes.get("/bot-rules/", getBotRules);
botRuleRoutes.get("/bot-rules/:id", getBotRuleById);
botRuleRoutes.put("/bot-rules/:id", updateBotRule);
botRuleRoutes.delete("/bot-rules/:id", deleteBotRule);

export default botRuleRoutes;
