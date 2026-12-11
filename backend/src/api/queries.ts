import {
  STALE_AFTER_SECONDS,
  MAX_VESSELS_PER_RESPONSE,
  clusterCellDeg,
  type VesselItem,
  type ClusterItem,
  type Bbox,
} from "shared";
import { pool } from "../db";

export type Envelope = Bbox | [Bbox, Bbox];

// Mapbox can report lons outside ±180 after a pan across the date line. Wrap first,
// then split into two boxes when the view still straddles 180.
export function envelopesFor(bbox: Bbox): Envelope {
  let [minLon, minLat, maxLon, maxLat] = bbox;
  if (maxLon - minLon >= 360) {
    return [-180, minLat, 180, maxLat];
  }

  minLon = wrapLon(minLon);
  maxLon = wrapLon(maxLon);
  if (minLon > maxLon) {
    return [
      [minLon, minLat, 180, maxLat],
      [-180, minLat, maxLon, maxLat],
    ];
  }
  return [minLon, minLat, maxLon, maxLat];
}

export function lonSpan(bbox: Bbox): number {
  const [minLon, , maxLon] = bbox;
  const span = maxLon - minLon;
  if (span >= 360) return 360;
  const wrappedMin = wrapLon(minLon);
  const wrappedMax = wrapLon(maxLon);
  if (wrappedMin > wrappedMax) return 180 - wrappedMin + (wrappedMax + 180);
  return wrappedMax - wrappedMin;
}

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
        round(sog::numeric, 1)::float8 AS sog,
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

export async function queryClusters(
  envelope: Envelope,
  zoom: number
): Promise<ClusterItem[]> {
  const cell = clusterCellDeg(Math.floor(zoom));
  const { sql, params } = envelopeSql(envelope);
  const staleIdx = params.length + 1;
  const cellIdx = params.length + 2;
  const result = await pool.query<{ lon: number; lat: number; count: string }>(
    `
      SELECT
        round(avg(lon)::numeric, 4)::float8 AS lon,
        round(avg(lat)::numeric, 4)::float8 AS lat,
        count(*)::text AS count
      FROM vessels
      WHERE ${sql}
        AND updated_at > now() - ($${staleIdx}::int * interval '1 second')
      GROUP BY floor(lon / $${cellIdx}), floor(lat / $${cellIdx})
      `,
    [...params, STALE_AFTER_SECONDS, cell]
  );

  return result.rows.map((row) => ({
    lon: row.lon,
    lat: row.lat,
    count: Number(row.count),
  }));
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

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 && lon > 0 ? 180 : wrapped;
}
