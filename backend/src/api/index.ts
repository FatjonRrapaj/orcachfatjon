import Fastify from "fastify";
import cors from "@fastify/cors";
import compress from "@fastify/compress";

import { pool } from "../db";
import { config } from "../config";
import { registerRoutes } from "./routes";

async function main() {
  const app = Fastify({
    logger: true,
  });
  await app.register(compress);
  await app.register(cors, { origin: true });
  await registerRoutes(app);
  await app.listen({ port: config.port, host: "0.0.0.0" });

  async function shutdown(): Promise<void> {
    await app.close();
    await pool.end();
  }

  process.on("SIGTERM", () => {
    void shutdown();
  });
  process.on("SIGINT", () => {
    void shutdown();
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
