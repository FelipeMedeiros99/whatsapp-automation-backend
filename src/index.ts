import "dotenv/config";

import app from "./app.js";
import { createRestrictionsDefault } from "./db/seed/defaults.js";
import { startDatabaseCleanupJob } from "./jobs/cleanup.job.js";
import { startBotReactivationJob } from "./jobs/reactivate-bot.job.js";

const PORT = process.env.PORT || 5002;

(async () => {
  await createRestrictionsDefault();

  startDatabaseCleanupJob();
  startBotReactivationJob();

  app.listen(Number(PORT), () => {
    console.log(`server running at port ${PORT}`);
  });
})();
