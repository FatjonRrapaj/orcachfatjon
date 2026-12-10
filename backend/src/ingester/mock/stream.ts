import type { AddressInfo } from "node:net";
import { WebSocketServer, type WebSocket } from "ws";
import { ANCHORAGES, LANES, type Lane } from "./lanes";

// A local stand-in for wss://stream.aisstream.io/v0/stream. It speaks the same
// protocol (subscribe within 3s, confirmation, binary JSON frames, compression)
// and emits aisstream-shaped PositionReports for about 20k simulated ships.

const TICK_MS = 100;
const SUBSCRIBE_TIMEOUT_MS = 3000;
// Fixed seed: a restarted ingester sees the same fleet, and positions come from the
// clock, so ships continue where they were instead of leaving 2 minutes of ghosts.
const FLEET_SEED = 20261210;
const KM_PER_DEG_LAT = 111.32;
const KM_PER_NM = 1.852;

// Flag-state prefixes (MID) of the registries that dominate real traffic.
const MIDS = [
  211, 218, 244, 245, 248, 256, 304, 351, 352, 353, 355, 357, 366, 367, 412,
  413, 414, 477, 538, 563, 564, 565, 636,
];
const NAME_FIRST = [
  "NORDIC",
  "BALTIC",
  "ATLANTIC",
  "PACIFIC",
  "HANSA",
  "ELBE",
  "WESER",
  "RHINE",
  "NORTHERN",
  "GOLDEN",
  "SILVER",
  "OCEAN",
  "POLAR",
  "CAPE",
  "GLOBAL",
  "ORIENT",
  "JADE",
  "CORAL",
  "ARCTIC",
  "IBERIAN",
  "AEGEAN",
  "CELTIC",
  "VIKING",
  "HAMBURG",
  "BREMEN",
  "KIEL",
  "LUBECK",
  "SINGA",
  "KOTA",
  "MARE",
  "STELLA",
  "AURORA",
];
const NAME_SECOND = [
  "TRADER",
  "EXPRESS",
  "PIONEER",
  "SPIRIT",
  "VOYAGER",
  "CARRIER",
  "HIGHWAY",
  "BREEZE",
  "WAVE",
  "HORIZON",
  "FORTUNE",
  "GLORY",
  "PRIDE",
  "QUEEN",
  "PRINCESS",
  "ENDEAVOUR",
  "NAVIGATOR",
  "MERCHANT",
  "FALCON",
  "DOLPHIN",
  "EAGLE",
  "PEARL",
  "DAWN",
  "BRIDGE",
  "HARMONY",
  "SUN",
  "RIVER",
  "BAY",
];

type Track = { lane: Lane; cum: number[]; total: number };

type Ship = {
  mmsi: number;
  name: string;
  reportSeconds: readonly [number, number];
  sendsHeading: boolean;
  track: Track | null;
  startDist: number;
  startDir: 1 | -1;
  side: number;
  knots: number;
  lon: number;
  lat: number;
  heading: number;
  status: number;
};

type Box = { minLat: number; maxLat: number; minLon: number; maxLon: number };

type Client = { ws: WebSocket; boxes: Box[] | null; positionReports: boolean };

export async function startMockStream(): Promise<string> {
  const ships = createFleet();
  const clients = new Set<Client>();

  const maxSeconds = Math.max(...ships.map((s) => s.reportSeconds[1]));
  const slots = Math.ceil((maxSeconds * 1000) / TICK_MS) + 1;
  const wheel: number[][] = Array.from({ length: slots }, () => []);
  ships.forEach((ship, i) => {
    const first = Math.random() * ship.reportSeconds[1];
    wheel[Math.max(1, Math.round((first * 1000) / TICK_MS)) % slots].push(i);
  });

  const server = new WebSocketServer({
    host: "127.0.0.1",
    port: 0,
    perMessageDeflate: { threshold: 0 },
  });
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  server.on("connection", (ws) => {
    const client: Client = { ws, boxes: null, positionReports: true };
    clients.add(client);
    const timer = setTimeout(() => {
      if (!client.boxes)
        ws.close(1008, "subscription not received within 3 seconds");
    }, SUBSCRIBE_TIMEOUT_MS);

    // A new message replaces the subscription, as on aisstream.
    ws.on("message", (raw) => {
      const boxes = parseSubscription(raw.toString());
      if (!boxes) {
        ws.send(
          JSON.stringify({
            error: "Invalid subscription: BoundingBoxes required",
          })
        );
        ws.close(1008, "invalid subscription");
        return;
      }
      clearTimeout(timer);
      client.boxes = boxes.boxes;
      client.positionReports = boxes.positionReports;
      const compressed = ws.extensions.includes("permessage-deflate");
      ws.send(
        Buffer.from(
          JSON.stringify({
            MessageType: "SubscriptionConfirmation",
            Message: { CompressionEnabled: compressed },
          })
        )
      );
    });
    ws.on("close", () => {
      clearTimeout(timer);
      clients.delete(client);
    });
    ws.on("error", () => clients.delete(client));
  });

  let cursor = 0;
  let processed = 0;
  const startedAt = Date.now();

  function processSlot(now: number): void {
    const due = wheel[cursor];
    wheel[cursor] = [];
    for (const i of due) {
      const ship = ships[i];
      const report = buildReport(ship, now);
      const lat = report.Message.PositionReport.Latitude;
      const lon = report.Message.PositionReport.Longitude;
      let frame: Buffer | null = null;
      for (const client of clients) {
        if (!client.boxes || !client.positionReports) continue;
        if (lat <= 90 && !client.boxes.some((b) => inBox(b, lat, lon)))
          continue;
        frame ??= Buffer.from(JSON.stringify(report));
        client.ws.send(frame);
      }
      const [lo, hi] = ship.reportSeconds;
      const next = Math.max(
        1,
        Math.round(((lo + Math.random() * (hi - lo)) * 1000) / TICK_MS)
      );
      wheel[(cursor + next) % slots].push(i);
    }
    cursor = (cursor + 1) % slots;
  }

  // Catch up on missed slots so the message rate stays right when timers drift.
  const ticker = setInterval(() => {
    const now = Date.now();
    const target = Math.floor((now - startedAt) / TICK_MS);
    if (target - processed > slots) processed = target - slots;
    while (processed < target) {
      processSlot(now);
      processed += 1;
    }
  }, TICK_MS);
  ticker.unref();

  const anchored = ships.filter((s) => !s.track).length;
  console.log(
    `mock stream: ${ships.length} ships (${
      ships.length - anchored
    } under way, ${anchored} at anchor)`
  );
  const { port } = server.address() as AddressInfo;
  return `ws://127.0.0.1:${port}`;
}

function createFleet(): Ship[] {
  const random = seededRandom(FLEET_SEED);
  const between = (min: number, max: number) => min + random() * (max - min);
  const used = new Set<number>();
  const ships: Ship[] = [];

  for (const lane of LANES) {
    const track = buildTrack(lane);
    for (let n = 0; n < lane.ships; n++) {
      const roll = random();
      const cruise = between(lane.maxKnots / 2, lane.maxKnots);
      const moored = lane.maxKnots === 0;
      const knots =
        moored || roll < 0.03
          ? 0
          : roll < 0.15
          ? between(3, lane.maxKnots / 2)
          : cruise;
      ships.push({
        ...identity(used, random),
        reportSeconds: lane.reportSeconds,
        sendsHeading: random() < 0.92,
        track,
        startDist: random() * track.total,
        startDir: random() < 0.5 ? 1 : -1,
        side: between(0.1, 0.9),
        knots,
        lon: 0,
        lat: 0,
        heading: 0,
        // AIS navigational status: 0 under way, 1 at anchor, 5 moored
        status: moored ? 5 : knots === 0 ? 1 : 0,
      });
    }
  }

  for (const spot of ANCHORAGES) {
    const kx = KM_PER_DEG_LAT * Math.cos((spot.lat * Math.PI) / 180);
    for (let n = 0; n < spot.ships; n++) {
      const r = spot.radiusKm * Math.sqrt(random());
      const angle = random() * 2 * Math.PI;
      ships.push({
        ...identity(used, random),
        reportSeconds: spot.reportSeconds,
        sendsHeading: random() < 0.7,
        track: null,
        startDist: 0,
        startDir: 1,
        side: 0,
        knots: 0,
        lon: spot.lon + (Math.cos(angle) * r) / kx,
        lat: spot.lat + (Math.sin(angle) * r) / KM_PER_DEG_LAT,
        heading: Math.floor(random() * 360),
        status: 1,
      });
    }
  }
  return ships;
}

function buildReport(ship: Ship, now: number) {
  let lon: number;
  let lat: number;
  let sog: number;
  let cog: number;
  let heading: number;

  if (ship.track) {
    const { dist, dir } = whereAt(ship, ship.track, now);
    // Positive offsets are left of the lane's direction; traffic keeps to starboard.
    const at = pointOnTrack(ship.track, dist, -dir * ship.side);
    const course = dir === 1 ? at.bearing : (at.bearing + 180) % 360;
    lon = at.lon;
    lat = at.lat;
    if (ship.knots === 0) {
      sog = 0;
      cog = 360;
      heading = Math.round(course) % 360;
    } else {
      sog = Math.max(0.6, ship.knots + jitter(0.3));
      cog = wrap360(course + jitter(1.5));
      heading = Math.round(wrap360(course + jitter(2))) % 360;
    }
  } else {
    // GPS noise of a few metres around the anchor position
    lon = ship.lon + jitter(0.00004);
    lat = ship.lat + jitter(0.00003);
    sog = Math.random() * 0.2;
    cog = Math.random() * 360;
    heading = ship.heading;
  }

  let trueHeading = ship.sendsHeading ? heading : 511;
  // Real feeds carry a trickle of "not available" values; parse.ts must drop them.
  if (Math.random() < 0.003) {
    lat = 91;
    lon = 181;
  } else if (Math.random() < 0.003) {
    sog = 102.3;
    trueHeading = 511;
  }

  const date = new Date(now);
  const latitude = round(lat, 6);
  const longitude = round(lon, 6);
  return {
    Message: {
      PositionReport: {
        Cog: round(cog, 1),
        CommunicationState: 0,
        Latitude: latitude,
        Longitude: longitude,
        MessageID: 1,
        NavigationalStatus: ship.status,
        PositionAccuracy: true,
        Raim: false,
        RateOfTurn: 0,
        RepeatIndicator: 0,
        Sog: round(sog, 1),
        Spare: 0,
        SpecialManoeuvreIndicator: 0,
        Timestamp: date.getUTCSeconds(),
        TrueHeading: trueHeading,
        UserID: ship.mmsi,
        Valid: true,
      },
    },
    MessageType: "PositionReport",
    MetaData: {
      MMSI: ship.mmsi,
      MMSI_String: ship.mmsi,
      ShipName: ship.name.padEnd(20),
      latitude,
      longitude,
      time_utc: `${date
        .toISOString()
        .replace("T", " ")
        .slice(0, 23)}000000 +0000 UTC`,
    },
  };
}

function buildTrack(lane: Lane): Track {
  const cum = [0];
  for (let i = 1; i < lane.points.length; i++) {
    const [x1, y1] = lane.points[i - 1];
    const [x2, y2] = lane.points[i];
    const kx = KM_PER_DEG_LAT * Math.cos((((y1 + y2) / 2) * Math.PI) / 180);
    cum.push(
      cum[i - 1] + Math.hypot((x2 - x1) * kx, (y2 - y1) * KM_PER_DEG_LAT)
    );
  }
  return { lane, cum, total: cum[cum.length - 1] };
}

// Ships shuttle back and forth along their lane forever. Deriving the spot from the
// clock (not from the last report) keeps the simulation stateless across restarts.
function whereAt(
  ship: Ship,
  track: Track,
  now: number
): { dist: number; dir: 1 | -1 } {
  const cycle = 2 * track.total;
  const travelled = ship.knots * KM_PER_NM * (now / 3_600_000);
  const p = (ship.startDist + travelled) % cycle;
  const outbound = p <= track.total;
  const dist = outbound ? p : cycle - p;
  if (ship.startDir === 1) return { dist, dir: outbound ? 1 : -1 };
  return { dist: track.total - dist, dir: outbound ? -1 : 1 };
}

function pointOnTrack(track: Track, dist: number, offset: number) {
  const { cum, lane } = track;
  let i = 0;
  while (i < cum.length - 2 && cum[i + 1] < dist) i++;
  const [x1, y1, w1] = lane.points[i];
  const [x2, y2, w2] = lane.points[i + 1];
  const segment = cum[i + 1] - cum[i];
  const t =
    segment > 0 ? Math.min(1, Math.max(0, (dist - cum[i]) / segment)) : 0;
  const kx = KM_PER_DEG_LAT * Math.cos((((y1 + y2) / 2) * Math.PI) / 180);
  const dx = (x2 - x1) * kx;
  const dy = (y2 - y1) * KM_PER_DEG_LAT;
  const len = Math.hypot(dx, dy) || 1;
  const sideKm = offset * (w1 + (w2 - w1) * t);
  return {
    lon: x1 + (x2 - x1) * t + ((-dy / len) * sideKm) / kx,
    lat: y1 + (y2 - y1) * t + ((dx / len) * sideKm) / KM_PER_DEG_LAT,
    bearing: wrap360((Math.atan2(dx, dy) * 180) / Math.PI),
  };
}

function identity(
  used: Set<number>,
  random: () => number
): { mmsi: number; name: string } {
  const pick = <T>(list: readonly T[]): T =>
    list[Math.floor(random() * list.length)];
  let mmsi = 0;
  do {
    mmsi = pick(MIDS) * 1_000_000 + Math.floor(random() * 1_000_000);
  } while (used.has(mmsi));
  used.add(mmsi);

  if (random() < 0.05) return { mmsi, name: "" };
  const suffix = random() < 0.2 ? ` ${1 + Math.floor(random() * 9)}` : "";
  return { mmsi, name: `${pick(NAME_FIRST)} ${pick(NAME_SECOND)}${suffix}` };
}

// mulberry32: tiny deterministic PRNG, good enough for simulated fleets.
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parseSubscription(
  raw: string
): { boxes: Box[]; positionReports: boolean } | null {
  let sub: unknown;
  try {
    sub = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof sub !== "object" || sub === null) return null;
  const { BoundingBoxes, FilterMessageTypes } = sub as Record<string, unknown>;
  if (!Array.isArray(BoundingBoxes) || BoundingBoxes.length === 0) return null;

  const boxes: Box[] = [];
  for (const box of BoundingBoxes) {
    // aisstream corners are [lat, lon], not [lon, lat]
    const corners = Array.isArray(box) ? box : [];
    const [a, b] = corners as unknown[];
    if (!isPair(a) || !isPair(b)) return null;
    boxes.push({
      minLat: Math.min(a[0], b[0]),
      maxLat: Math.max(a[0], b[0]),
      minLon: Math.min(a[1], b[1]),
      maxLon: Math.max(a[1], b[1]),
    });
  }
  const types = Array.isArray(FilterMessageTypes) ? FilterMessageTypes : [];
  return {
    boxes,
    positionReports: types.length === 0 || types.includes("PositionReport"),
  };
}

function isPair(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  );
}

function inBox(box: Box, lat: number, lon: number): boolean {
  return (
    lat >= box.minLat &&
    lat <= box.maxLat &&
    lon >= box.minLon &&
    lon <= box.maxLon
  );
}

function jitter(amount: number): number {
  return (Math.random() * 2 - 1) * amount;
}

function wrap360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}
