import app from "./app.js";
import { env } from "./config/env.js";
import { registerJobs } from "./jobs/index.js";

app.listen(env.PORT, () => {
  console.log(`Server running on port ${env.PORT}`);
  registerJobs();
});
