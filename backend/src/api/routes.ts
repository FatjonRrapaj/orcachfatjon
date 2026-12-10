import { FastifyInstance } from "fastify";
import { queryHealth } from "./queries";

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health", async (_req, reply) => {
    try {
      const health = await queryHealth();
      return { ok: true, ...health };
    } catch (err) {
      app.log.error(err);
      return reply.code(503).send({ ok: false });
    }
  });
}
