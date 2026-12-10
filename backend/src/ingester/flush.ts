import pg from "pg";
import { config } from "../config";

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
