export type Vessel = {
  mmsi: number;
  name: string | null;
  lon: number;
  lat: number;
  sog: number | null;
  cog: number | null;
  heading: number | null;
};

type Json = Record<string, unknown>;

export function parsePositionReport(raw: unknown): Vessel | null {
  if (!isObject(raw) || raw.MessageType !== "PositionReport") return null;

  const message = isObject(raw.Message) ? raw.Message : null;
  const report =
    message && isObject(message.PositionReport) ? message.PositionReport : null;
  const meta = isObject(raw.MetaData) ? raw.MetaData : null;
  if (!report) return null;

  if (report.Valid === false) return null;

  const lat = firstNumber(
    report.Latitude,
    report.latitude,
    meta?.Latitude,
    meta?.latitude
  );
  const lon = firstNumber(
    report.Longitude,
    report.longitude,
    meta?.Longitude,
    meta?.longitude
  );
  const mmsi = firstNumber(report.UserID, meta?.MMSI);
  if (lat === null || lon === null || mmsi === null) return null;

  // 91 / 181 are the AIS "not available" markers; 0,0 is almost always junk.
  if (lat === 91 || lon === 181) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  if (lat === 0 && lon === 0) return null;

  const nameRaw =
    typeof meta?.ShipName === "string" ? meta.ShipName.trim() : "";
  const sog = decodeSog(firstNumber(report.Sog));
  const cog = decodeCog(firstNumber(report.Cog));
  const heading = decodeHeading(firstNumber(report.TrueHeading));

  return {
    mmsi,
    name: nameRaw.length > 0 ? nameRaw : null,
    lon,
    lat,
    sog,
    cog,
    heading,
  };
}

// AIS encodes "unknown speed" as 102.3 knots.
function decodeSog(sog: number | null): number | null {
  if (sog === null || sog >= 102.3) return null;
  return sog;
}

// Course 360 means not available.
function decodeCog(cog: number | null): number | null {
  if (cog === null || cog >= 360 || cog < 0) return null;
  return cog;
}

// True heading 511 means not available; anything outside 0–359 is junk.
function decodeHeading(heading: number | null): number | null {
  if (heading === null) return null;
  if (heading === 511 || heading < 0 || heading > 359) return null;
  return heading;
}

function firstNumber(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "") {
      const n = Number(value);
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null;
}
