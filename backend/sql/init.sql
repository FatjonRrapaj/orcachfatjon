CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS vessels (
  mmsi bigint PRIMARY KEY,
  name text,
  lon double precision NOT NULL,
  lat double precision NOT NULL,
  geom geometry(Point, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(lon, lat), 4326)
  ) STORED,
  sog real,
  cog real,
  heading smallint,
  updated_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS vessels_geom_gix ON vessels USING gist (geom);
CREATE INDEX IF NOT EXISTS vessels_updated_at_idx ON vessels (updated_at);

-- Every row is rewritten many times an hour, so leave room on the page and vacuum sooner.
ALTER TABLE vessels SET (
  fillfactor = 70,
  autovacuum_vacuum_scale_factor = 0.05,
  autovacuum_analyze_scale_factor = 0.02
);
