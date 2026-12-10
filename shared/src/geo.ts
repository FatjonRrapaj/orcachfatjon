import { VESSEL_BBOX_STEP_DEG, VESSEL_MIN_ZOOM } from "./constants";
import type { Bbox } from "./types";

// ~60 screen pixels on Mapbox's 512px tiles, so cluster dots don't pile up.
export function clusterCellDeg(zoomInt: number): number {
  return 45 / 2 ** zoomInt;
}

export function padBbox(bbox: Bbox, fraction: number): Bbox {
  const [minLon, minLat, maxLon, maxLat] = bbox;
  const lonPad = (maxLon - minLon) * fraction;
  const latPad = (maxLat - minLat) * fraction;
  return [
    clamp(minLon - lonPad, -180, 180),
    clamp(minLat - latPad, -85, 85),
    clamp(maxLon + lonPad, -180, 180),
    clamp(maxLat + latPad, -85, 85),
  ];
}

// Snap outward so small pans keep the same request, and nearby viewers share one URL.
export function quantizeBbox(bbox: Bbox, step: number): Bbox {
  const [minLon, minLat, maxLon, maxLat] = bbox;
  return [
    Math.floor(minLon / step) * step,
    Math.floor(minLat / step) * step,
    Math.ceil(maxLon / step) * step,
    Math.ceil(maxLat / step) * step,
  ];
}

export function bboxStepFor(zoom: number): number {
  if (zoom >= VESSEL_MIN_ZOOM) return VESSEL_BBOX_STEP_DEG;
  return clusterCellDeg(Math.floor(zoom)) * 4;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
