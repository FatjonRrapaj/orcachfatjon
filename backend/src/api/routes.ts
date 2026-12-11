import { FastifyInstance } from "fastify";
import { z } from "zod";

import {
  VESSEL_MIN_ZOOM,
  MAX_VESSEL_BBOX_SPAN_DEG,
  type Bbox,
  type ViewportResponse,
} from "shared";
import { queryHealth } from "./queries";
import { envelopesFor, lonSpan, queryClusters, queryVessels } from "./queries";
import { cached } from "./cache";

const CACHE_TTL_MS = 2000;

const querySchema = z.object({
  bbox: z.string(),
  zoom: z.coerce.number(),
});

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
  app.get("/vessels", async (req, reply) => {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "bbox and zoom are required" });
    }

    const bbox = parseBbox(parsed.data.bbox);
    if (!bbox) {
      return reply
        .code(400)
        .send({ error: "bbox must be minLon,minLat,maxLon,maxLat" });
    }

    const zoom = parsed.data.zoom;
    if (!Number.isFinite(zoom)) {
      return reply.code(400).send({ error: "zoom must be a number" });
    }

    const vesselsMode = zoom >= VESSEL_MIN_ZOOM;
    if (vesselsMode) {
      const latSpan = bbox[3] - bbox[1];
      if (
        lonSpan(bbox) > MAX_VESSEL_BBOX_SPAN_DEG ||
        latSpan > MAX_VESSEL_BBOX_SPAN_DEG
      ) {
        return reply.code(400).send({ error: "bbox too large for vessels" });
      }
    }

    const envelope = envelopesFor(bbox);
    const z = Math.floor(zoom);
    const key = vesselsMode
      ? `vessels:${bbox.map(fmt).join(",")}`
      : `clusters:${z}:${bbox.map(fmt).join(",")}`;

    const body = await cached(
      key,
      CACHE_TTL_MS,
      async (): Promise<ViewportResponse> => {
        if (vesselsMode) {
          const result = await queryVessels(envelope);
          return {
            mode: "vessels",
            items: result.items,
            truncated: result.truncated,
          };
        }
        const items = await queryClusters(envelope, zoom);
        return { mode: "clusters", items };
      }
    );

    reply.header("Cache-Control", "public, max-age=2");
    return body;
  });
}

function parseBbox(raw: string): Bbox | null {
  const parts = raw.split(",").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  const [minLon, minLat, maxLon, maxLat] = parts;
  if (minLat > maxLat) return null;
  return [minLon, minLat, maxLon, maxLat];
}

function fmt(n: number): string {
  return n.toFixed(5);
}
