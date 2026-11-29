import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";
import webpush from "web-push";

const database = process.env.ONTIK_QA_TEST_DATABASE_URL;
const password = process.env.QA_FLOW_BROWSER_PASSWORD;
const token = process.env.QA_FLOW_INGEST_TOKEN;
if (!database || !password || !token) throw new Error("Start the QA flow suite from the frontend Playwright config.");
const target = new URL(database);
if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname) || !target.pathname.endsWith("_test")) {
  throw new Error("Use a local PostgreSQL database whose name ends in _test.");
}

const ownerId = "187a8ec6-928b-4078-b10c-99697769889c";
const ownerEmail = "qa-flow-owner@example.test";
const vapid = webpush.generateVAPIDKeys();
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: database,
  INGEST_TOKEN: token,
  ONTIK_OWNER_USER_ID: ownerId,
  JWT_ACCESS_SECRET: randomBytes(32).toString("hex"),
  CORS_ORIGIN: "http://127.0.0.1:55440",
  VAPID_PUBLIC_KEY: vapid.publicKey,
  VAPID_PRIVATE_KEY: vapid.privateKey,
  VAPID_SUBJECT: "mailto:qa-flow@example.test",
});

const root = new URL("../", import.meta.url);
const run = (path: string, ...args: string[]) => execFileSync(
  process.execPath, [fileURLToPath(new URL(path, root)), ...args], { cwd: fileURLToPath(root), stdio: "inherit" },
);
run("node_modules/prisma/build/index.js", "generate");
run("node_modules/prisma/build/index.js", "migrate", "deploy");
run("node_modules/tsx/dist/cli.mjs", "src/ontik/seed.ts");

const { default: prisma } = await import("../src/lib/prisma.js");
const hashedPassword = await bcrypt.hash(password, 10);
await prisma.user.upsert({
  where: { id: ownerId },
  create: { id: ownerId, email: ownerEmail, password: hashedPassword, name: "QA Flow Test Owner" },
  update: { password: hashedPassword },
});
const { default: app } = await import("../src/app.js");
app.listen(55439, "127.0.0.1", () => console.log("QA Flow test API ready"));
