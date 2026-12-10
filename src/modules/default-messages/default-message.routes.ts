import { Router } from "express";
import {
  addDefaultMessage,
  deleteDefaultMessage,
  getDefaultMessages,
  updateMessages,
} from "./default-message.controller.js";

const defaultMessageRoutes = Router();

defaultMessageRoutes.get("/default_messages/", getDefaultMessages);
defaultMessageRoutes.put("/default_messages/:id", updateMessages);
defaultMessageRoutes.post("/default_messages/", addDefaultMessage);
defaultMessageRoutes.delete("/default_messages/:id", deleteDefaultMessage);

export default defaultMessageRoutes;
