import "dotenv/config";
import Fastify from "fastify";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import { registerCommandRoutes } from "./routes/commands.js";

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? "info" } });
await app.register(helmet);
await app.register(cors, { origin: false });
app.get("/health", async () => ({ name: "NOVARA API", status: "ok", version: "2.0.0", timestamp: new Date().toISOString() }));
await registerCommandRoutes(app);
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
try { await app.listen({ port, host }); } catch (error) { app.log.error(error); process.exit(1); }
