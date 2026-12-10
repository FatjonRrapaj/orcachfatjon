import pg from "pg";
import { config } from "../config";
import type { Vessel } from "./parse";

const UPSERT = `
INSERT INTO vessels (mmsi, name, lon, lat, sog, cog, heading, updated_at)
SELECT mmsi, name, lon, lat, sog, cog, heading, now()
FROM unnest(
  $1::bigint[],
  $2::text[],
  $3::float8[],
  $4::float8[],
  $5::real[],
  $6::real[],
  $7::smallint[]
) AS t(mmsi, name, lon, lat, sog, cog, heading)
ON CONFLICT (mmsi) DO UPDATE SET
  name = COALESCE(EXCLUDED.name, vessels.name),
  lon = EXCLUDED.lon,
  lat = EXCLUDED.lat,
  sog = EXCLUDED.sog,
  cog = EXCLUDED.cog,
  heading = EXCLUDED.heading,
  updated_at = EXCLUDED.updated_at
`;

let client: pg.Client | null = null;

export async function openFlushClient(): Promise<void> {
  client = new pg.Client({ connectionString: config.databaseUrl });
  await client.connect();
  // Losing the last fraction of a second on a crash is fine; this makes the 1s upserts cheaper.
  await client.query("SET synchronous_commit = off");
}

export async function closeFlushClient(): Promise<void> {
  if (!client) return;
  await client.end();
  client = null;
}

export async function flushVessels(
  batch: Map<number, Vessel>
): Promise<number> {
  if (!client || batch.size === 0) return 0;

  const rows = [...batch.values()];
  const started = Date.now();
  await client.query(UPSERT, [
    rows.map((v) => v.mmsi),
    rows.map((v) => v.name),
    rows.map((v) => v.lon),
    rows.map((v) => v.lat),
    rows.map((v) => v.sog),
    rows.map((v) => v.cog),
    rows.map((v) => v.heading),
  ]);
  return Date.now() - started;
}

export async function deleteStale(): Promise<number> {
  if (!client) return 0;
  const result = await client.query(
    `DELETE FROM vessels WHERE updated_at < now() - $1::interval`,
    [config.staleDeleteAfter]
  );
  return result.rowCount ?? 0;
}

export async function rowCount(): Promise<number> {
  if (!client) return 0;
  const result = await client.query<{ n: string }>(
    "SELECT count(*)::text AS n FROM vessels"
  );
  return Number(result.rows[0]?.n ?? 0);
}
