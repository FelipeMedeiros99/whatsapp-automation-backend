import express, { json } from "express";
import cors from "cors";

import connectionRoutes from "./modules/connection/connection.routes.js";
import restrictionRoutes from "./modules/restrictions/restriction.routes.js";
import defaultMessageRoutes from "./modules/default-messages/default-message.routes.js";
import contactRoutes from "./modules/contacts/contact.routes.js";
import botRuleRoutes from "./modules/bot-rules/bot-rule.routes.js";
import { handleErrorMiddleware } from "./shared/http/error-middleware.js";

const app = express();
app.use(cors());
app.use(json());

const baseUrl = process.env.BASE_URL || "/whatsapp/";

app.get("/", (req, res) => res.send("Hello World!"));

app.use(baseUrl, connectionRoutes);
app.use(baseUrl, restrictionRoutes);
app.use(baseUrl, defaultMessageRoutes);
app.use(baseUrl, contactRoutes);
app.use(baseUrl, botRuleRoutes);

app.use(handleErrorMiddleware);

export default app;
