import type { Bbox, ViewportResponse } from 'shared';
import { appConfig } from '../config';

export async function fetchVessels(
  bbox: Bbox,
  zoom: number,
): Promise<ViewportResponse> {
  const params = new URLSearchParams({
    bbox: bbox.join(','),
    zoom: String(zoom),
  });
  const res = await fetch(`${appConfig.apiUrl}/vessels?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`vessels request failed: ${res.status}`);
  }
  return (await res.json()) as ViewportResponse;
}
