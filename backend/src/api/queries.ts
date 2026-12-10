import {
  STALE_AFTER_SECONDS,
  MAX_VESSELS_PER_RESPONSE,
  type VesselItem,
  type Bbox,
} from "shared";
import { pool } from "../db";

export type Envelope = Bbox | [Bbox, Bbox];

export async function queryHealth(): Promise<{
  freshVessels: number;
  lastIngestAt: string | null;
}> {
  const result = await pool.query<{
    fresh: string;
    last: Date | null;
  }>(
    `
      SELECT
        count(*) FILTER (
          WHERE updated_at > now() - ($1::int * interval '1 second')
        )::text AS fresh,
        max(updated_at) AS last
      FROM vessels
      `,
    [STALE_AFTER_SECONDS]
  );
  const row = result.rows[0];
  return {
    freshVessels: Number(row?.fresh ?? 0),
    lastIngestAt: row?.last ? row.last.toISOString() : null,
  };
}

export async function queryVessels(envelope: Envelope): Promise<{
  items: VesselItem[];
  truncated: boolean;
}> {
  const { sql, params } = envelopeSql(envelope);
  const staleIdx = params.length + 1;
  const limitIdx = params.length + 2;
  const result = await pool.query<{
    id: string;
    lon: number;
    lat: number;
    bearing: number | null;
    sog: number | null;
    name: string | null;
    age: number;
  }>(
    `
      SELECT
        mmsi::text AS id,
        round(lon::numeric, 5)::float8 AS lon,
        round(lat::numeric, 5)::float8 AS lat,
        CASE
          WHEN heading IS NOT NULL THEN heading::float8
          WHEN cog IS NOT NULL AND sog > 0.5 THEN cog::float8
          ELSE NULL
        END AS bearing,
        sog::float8 AS sog,
        name,
        floor(extract(epoch FROM (now() - updated_at)))::int AS age
      FROM vessels
      WHERE ${sql}
        AND updated_at > now() - ($${staleIdx}::int * interval '1 second')
      ORDER BY updated_at DESC
      LIMIT $${limitIdx}
      `,
    [...params, STALE_AFTER_SECONDS, MAX_VESSELS_PER_RESPONSE + 1]
  );

  const truncated = result.rows.length > MAX_VESSELS_PER_RESPONSE;
  const rows = truncated
    ? result.rows.slice(0, MAX_VESSELS_PER_RESPONSE)
    : result.rows;
  return {
    truncated,
    items: rows.map((row) => ({
      id: Number(row.id),
      lon: row.lon,
      lat: row.lat,
      bearing: row.bearing,
      sog: row.sog,
      name: row.name,
      age: row.age,
    })),
  };
}

function envelopeSql(envelope: Envelope): { sql: string; params: number[] } {
  if (isSplit(envelope)) {
    const [a, b] = envelope;
    return {
      sql: `(geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
          OR geom && ST_MakeEnvelope($5, $6, $7, $8, 4326))`,
      params: [...a, ...b],
    };
  }
  return {
    sql: `geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)`,
    params: [...envelope],
  };
}

function isSplit(envelope: Envelope): envelope is [Bbox, Bbox] {
  return Array.isArray(envelope[0]);
}
