import { create } from 'zustand';

import { type Bbox } from 'shared';
import { appConfig } from '../config';

type ViewportState = {
  bbox: Bbox;
  zoom: number;
  setViewport: (bbox: Bbox, zoom: number) => void;
};

export const useViewport = create<ViewportState>(set => ({
  //TODO: move to a config (this is hambug coords)
  bbox: initialBbox(
    appConfig.startLon,
    appConfig.startLat,
    appConfig.startZoom,
  ),
  zoom: appConfig.startZoom,
  setViewport: (bbox, zoom) => set({ bbox, zoom }),
}));

// First request happens before the map reports its real bounds. Size the box from
// zoom so a Hamburg demo at zoom 13 stays inside the 1° vessels limit.
function initialBbox(lon: number, lat: number, zoom: number): Bbox {
  const lonSpan = Math.min(40, 360 / 2 ** Math.max(zoom, 0));
  const latSpan = lonSpan / 2;
  return [
    lon - lonSpan / 2,
    lat - latSpan / 2,
    lon + lonSpan / 2,
    lat + latSpan / 2,
  ];
}
