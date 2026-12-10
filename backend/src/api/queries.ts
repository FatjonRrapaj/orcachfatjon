import { STALE_AFTER_SECONDS } from "shared";
import { pool } from "../db";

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
