import type { Vessel } from "./ingester/parse";
import {
  closeFlushClient,
  flushVessels,
  openFlushClient,
  rowCount,
} from "./ingester/flush";

function batchOf(vessels: Vessel[]): Map<number, Vessel> {
  return new Map(vessels.map((v) => [v.mmsi, v]));
}

async function main(): Promise<void> {
  await openFlushClient();

  console.log("--- first flush: 3 new ships ---");
  await flushVessels(
    batchOf([
      {
        mmsi: 211000001,
        name: "HAPPY SAILOR",
        lon: 9.97,
        lat: 53.54,
        sog: 8.2,
        cog: 95,
        heading: 90,
      },
      {
        mmsi: 211000002,
        name: null,
        lon: 9.95,
        lat: 53.53,
        sog: 0.1,
        cog: null,
        heading: null,
      },
      {
        mmsi: 211000003,
        name: "ELBE TRADER",
        lon: 10.01,
        lat: 53.55,
        sog: 12.4,
        cog: 270,
        heading: null,
      },
    ])
  );
  console.log("rows after first flush:", await rowCount());

  console.log("--- second flush: same 3 ships, one moved, one gets a name ---");
  await flushVessels(
    batchOf([
      {
        mmsi: 211000001,
        name: "HAPPY SAILOR",
        lon: 9.99,
        lat: 53.545,
        sog: 8.5,
        cog: 96,
        heading: 91,
      },
      {
        mmsi: 211000002,
        name: "NOW NAMED",
        lon: 9.95,
        lat: 53.53,
        sog: 0.1,
        cog: null,
        heading: null,
      },
      {
        mmsi: 211000003,
        name: "ELBE TRADER",
        lon: 10.01,
        lat: 53.55,
        sog: 12.4,
        cog: 270,
        heading: null,
      },
    ])
  );
  console.log("rows after second flush:", await rowCount());

  console.log("--- third flush: name missing, old name should survive ---");
  await flushVessels(
    batchOf([
      {
        mmsi: 211000003,
        name: null,
        lon: 10.02,
        lat: 53.551,
        sog: 12.1,
        cog: 271,
        heading: null,
      },
    ])
  );
  console.log("rows after third flush:", await rowCount());

  await closeFlushClient();
}

main().catch(async (err) => {
  console.error(err);
  await closeFlushClient();
  process.exit(1);
});
