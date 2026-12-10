import WebSocket from "ws";
import { config } from "../config";
import { parsePositionReport, type Vessel } from "./parse";
import {
  closeFlushClient,
  deleteStale,
  flushVessels,
  openFlushClient,
  rowCount,
} from "./flush";
import { startMockStream } from "./mock/stream";

const AISSTREAM_URL = "wss://stream.aisstream.io/v0/stream";
const WATCHDOG_MS = 60_000;
const FLUSH_MS = 1000;
const STATS_MS = 30_000;
const JANITOR_MS = 60_000;

let streamUrl = AISSTREAM_URL;
let buffer = new Map<number, Vessel>();
let socket: WebSocket | null = null;
let stopping = false;
let reconnectDelay = 1000;
let lastMessageAt = Date.now();
let connectedAt = 0;
let messagesSinceStats = 0;
let lastBatchSize = 0;
let reconnectTimer: NodeJS.Timeout | null = null;

async function main(): Promise<void> {
  if (!config.aisstreamApiKey) {
    console.log("aisstreamApiKey: ", config.aisstreamApiKey);
    // throw new Error("missing env AISSTREAM_API_KEY");
    //this creates a mock stream of vessels since we dont have an aisstream api key
    streamUrl = await startMockStream();
  }

  await openFlushClient();
  connect();

  setInterval(() => {
    void tickFlush();
  }, FLUSH_MS);

  setInterval(() => {
    void tickStats();
  }, STATS_MS);

  setInterval(() => {
    void tickJanitor();
  }, JANITOR_MS);

  setInterval(() => {
    if (stopping || !socket) return;
    if (Date.now() - lastMessageAt > WATCHDOG_MS) {
      console.log("no message for 60s, reconnecting");
      socket.terminate();
    }
  }, 10_000);
}

function connect(): void {
  if (stopping) return;

  const ws = new WebSocket(streamUrl, { perMessageDeflate: true });
  socket = ws;

  ws.on("open", () => {
    connectedAt = Date.now();
    lastMessageAt = Date.now();
    ws.send(
      JSON.stringify({
        APIKey: config.aisstreamApiKey,
        BoundingBoxes: [
          [
            [-90, -180],
            [90, 180],
          ],
        ],
        FilterMessageTypes: ["PositionReport"],
      })
    );
  });

  ws.on("message", (data) => {
    lastMessageAt = Date.now();
    messagesSinceStats += 1;
    let parsed: unknown;
    try {
      parsed = JSON.parse(data.toString());
    } catch {
      return;
    }

    if (!isObject(parsed)) return;
    if (parsed.MessageType === "SubscriptionConfirmation") {
      const message = isObject(parsed.Message) ? parsed.Message : null;
      const compressed = message?.CompressionEnabled === true;
      console.log(
        `ingester connected, compression ${compressed ? "on" : "off"}`
      );
      return;
    }

    const vessel = parsePositionReport(parsed);
    if (!vessel) return;
    buffer.set(vessel.mmsi, vessel);
  });

  ws.on("close", () => scheduleReconnect());
  ws.on("error", (err) => {
    console.log(`socket error: ${err.message}`);
  });
}

function scheduleReconnect(): void {
  if (stopping || reconnectTimer) return;
  if (connectedAt && Date.now() - connectedAt > 30_000) reconnectDelay = 1000;

  const jitter = reconnectDelay * (0.5 + Math.random() * 0.5);
  console.log(`reconnecting in ${Math.round(jitter)}ms`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    reconnectDelay = Math.min(30_000, reconnectDelay * 2);
    connect();
  }, jitter);
}

async function tickFlush(): Promise<void> {
  // Swap first so the socket handler keeps writing while this batch goes to Postgres.
  const batch = buffer;
  buffer = new Map();
  lastBatchSize = batch.size;
  if (batch.size === 0) return;

  try {
    await flushVessels(batch);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`flush failed, dropping ${batch.size} vessels: ${message}`);
  }
}

async function tickStats(): Promise<void> {
  const rate = (messagesSinceStats / (STATS_MS / 1000)).toFixed(1);
  messagesSinceStats = 0;
  try {
    const rows = await rowCount();
    console.log(
      `messages/s ${rate}, last batch ${lastBatchSize}, rows ${rows}`
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`stats failed: ${message}`);
  }
}

async function tickJanitor(): Promise<void> {
  try {
    const deleted = await deleteStale();
    if (deleted > 0) console.log(`janitor deleted ${deleted} rows`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`janitor failed: ${message}`);
  }
}

async function shutdown(): Promise<void> {
  if (stopping) return;
  stopping = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  socket?.close();
  try {
    await flushVessels(buffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`final flush failed: ${message}`);
  }
  await closeFlushClient();
  process.exit(0);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

process.on("SIGTERM", () => {
  void shutdown();
});
process.on("SIGINT", () => {
  void shutdown();
});

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
