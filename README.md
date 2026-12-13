# VesselCluster

This app is built to solve the coding challenge the GetOrca Presented

## App Demo (video)

Walkthrough of the map: clusters → zooming in → individual vessels → vessel details.

[Watch the demo](docs/explanation.mp4)

<video src="docs/explanation.mp4" controls width="100%"></video>

## What's in here

This is a monorepo contains the App and the Backend Inside.

```
backend/   the ingester and the API (TypeScript, Fastify, Postgres/PostGIS)
app/       the React Native app (React Native CLI, Mapbox, TanStack Query, Zustand)
shared/    a few constants and types both sides use, so they can't disagree
```

## the architecture

```
aisstream.io ──(1 WebSocket)──▶ INGESTER ──(1 upsert per second)──▶ POSTGIS ◀──(SQL)── API ◀──(poll every 4 s)── APP
```

There are three running pieces, and the two backend processes never talk to each other. They only share the database table:

- The ingester writes the table.
- The API reads it.

## The App

The App (VesselCluster) is built in bare React Native since MapBox is not supported in Expo.
It uses TanStack Query for handling/caching the requests, MapBox for the map, Zustand for state management.

The App is named VesselCluster because besides meeting the requirements, for a better UX, it presents clusters of ships in the MAP, in zoom levels below 12.

## App Demo

Clusters at a low zoom (traffic overview, not individual ships):

![Clusters zoomed out](docs/demo-clusters-zoomed-out.png)

Closer zoom — smaller clusters / fewer ships per bubble:

![Clusters closer](docs/demo-clusters-closer.png)

Zoom 12 and above — individual vessels as arrows (heading) on the map:

![Individual vessels](docs/demo-vessels.png)

Tap a vessel — map centers on it and a bottom sheet shows its info (name, MMSI, lat/lon, speed, course, last update):

![Vessel bottom sheet](docs/demo-vessel-sheet.png)

## The Backend

The Backend is built in TypeScript, Postgres, Fastify and lives inside Docker Containers.

I choose Postgres after some research I did so I could utilize the benefits of PostGIS to make my solution performant as I wanted.

## The Idea

I use a service called “Ingester” that establishesh a websocket connection with the aissstream and fills the data into a Postgress DB each second

The Api: Answers the “What’s in the box” question only. It receives the boundingbox and the zoom level from the App, and returns the data based on that.

I query that data every 4 seconds using the bounding box of the Users screen (provided by MapBox) to get the vessel coordinates and data on that part of the Map, that the user is seeing.

## 2 Modes

I query and present the data in 2 modes; for zoom level 12 an above, I show the individual vessels with all their available data.
I only get the data that the user is able to see on that part of the screen + a bit extra offscreen data for for a better UX.

For a zoom level below 12, I show clusters, just the number of ships on an area.

## The clusters

At zoom 4 over Europe, there are around 15,000 ships in view: megabytes of JSON every 4 seconds, and an unreadable blob on screen. At that zoom, users want to see where the traffic is, not individual ships.

### The efficient querying idea

![The efficient querying idea](docs/efficient-querying-bbox.webp)

The big rectangle is the FULL WORLD MAP. The phone is the APP SCREEN. The dotted rectangle around the phone is the BBox the app actually queries — the visible viewport from MapBox, plus a bit of offscreen padding. The API only answers for that dotted area, not for the whole world. The app queries on this dotted area (BBox).

Lay an invisible grid over the world, count the ships per cell, and return one `{ lon, lat, count }` per non-empty cell.

Cell size: `clusterCellDeg(z) = 45 / 2^z`

- At zoom 0, Mapbox draws the whole world (360°) 512 px wide. 45° is one eighth of that, which is 64 px.
- Each zoom level doubles the map and halves the cell, so a cell is always about 64 px on screen, at every zoom. Bubbles are evenly spaced visually, never piled up, never sparse.
- Examples: zoom 2 gives 11.25° (country-sized), zoom 4 gives 2.81° (a region), zoom 8 gives 0.18° (a city), zoom 11 gives 0.022° (a harbour).

Note: this is an invisible grid that returns the lat, long and count per each not empty cell, and does not utilize the “SuperCluster” feature of the MapBox wich would reuqire the all entire dataset, and go against our optimization.

## the Problem

AiisStream is shoutting down a couple of days from now (31 Dec) And does not release new Api Keys.

## The Solution

I (with the help of AI) have built a mock service that mocks the data and the load of the real serivce, and also have asked your team for a spare API key so I could use :/

If you want me to use another service, let me know please (e.g OpenWaters.io)

## How to run the app

You will need Docker, Node 22+

1. Start the server and the DB

```
docker compose up --build
curl localhost:3000/health
```

And on from the App level:

```
npm install
```

ios (one time)

```
cd ios && pod install
```

Then from the app level

```
Npm run ios
```

android:

```
npm run android
```

## Ports and hosts

- 5432: Postgres/PostGIS (postgres://ais:ais@localhost:5432/ais from your Mac, host db inside Docker)
- 3000: the API (http://localhost:3000)
- 10.0.2.2:3000: the API from the Android emulator
- your Mac's LAN IP, port 3000: from a real phone, set as API_URL
- the ingester exposes no port. The mock stream runs on a random port on 127.0.0.1 inside the ingester.

## Environment variables

- MAPBOX_PUBLIC_TOKEN
- DATABASE_URL
- AISSTREAM_API_KEY (empty means the mock stream)
