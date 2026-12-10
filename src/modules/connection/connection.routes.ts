import { Router } from "express";
import {
  connect,
  disconnectClient,
  getDiagnostics,
  getStatus,
} from "./connection.controller.js";

const connectionRoutes = Router();

connectionRoutes.get("/connect/", connect);
connectionRoutes.get("/disconnect/", disconnectClient);
connectionRoutes.get("/status/", getStatus);
connectionRoutes.get("/diagnostics/", getDiagnostics);

export default connectionRoutes;
