import { Router } from "express";
import {
  getRestriction,
  updateRestriction,
} from "./restriction.controller.js";

const restrictionRoutes = Router();

restrictionRoutes.get("/restriction/", getRestriction);
restrictionRoutes.put("/restriction/:id", updateRestriction);

export default restrictionRoutes;
