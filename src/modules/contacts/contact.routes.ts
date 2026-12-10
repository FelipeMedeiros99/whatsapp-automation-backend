import { Router } from "express";
import {
  deleteUser,
  getUsers,
  toggleActiveIAResponse,
} from "./contact.controller.js";

const contactRoutes = Router();

contactRoutes.get("/users/", getUsers);
contactRoutes.put("/users/:number", toggleActiveIAResponse);
contactRoutes.delete("/users/:number", deleteUser);

export default contactRoutes;
