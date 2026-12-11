import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  POLL_INTERVAL_MS,
  STALE_AFTER_SECONDS,
  VESSEL_MIN_ZOOM,
  VIEWPORT_PADDING,
  bboxStepFor,
  padBbox,
  quantizeBbox,
  type ViewportResponse,
} from 'shared';
import { useViewport } from '../store/viewport';
import { fetchVessels } from './fetchVessels';

export function useVessels() {
  const bbox = useViewport(s => s.bbox);
  const zoom = useViewport(s => s.zoom);
  const mode = zoom >= VESSEL_MIN_ZOOM ? 'vessels' : 'clusters';

  // Small pans keep the same key, so nothing is refetched. Crossing a quantization
  // boundary or a zoom level changes the key and fetches the new area.
  const quantized = quantizeBbox(
    padBbox(bbox, VIEWPORT_PADDING),
    bboxStepFor(zoom),
  );

  const query = useQuery({
    queryKey: [
      'vessels',
      mode,
      mode === 'clusters' ? Math.floor(zoom) : null,
      quantized,
    ],
    queryFn: () => fetchVessels(quantized, zoom),
    refetchInterval: POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    placeholderData: keepPreviousData,
    staleTime: POLL_INTERVAL_MS - 500,
    gcTime: 30_000,
  });

  // Re-run the freshness filter between polls. Server age plus local elapsed time
  // avoids clock-skew bugs between the phone and the API.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  const data = filterStale(query.data, query.dataUpdatedAt, now);
  return { ...query, data };
}

function filterStale(
  data: ViewportResponse | undefined,
  dataUpdatedAt: number,
  now: number,
): ViewportResponse | undefined {
  if (!data || data.mode !== 'vessels') return data;
  const elapsed = (now - dataUpdatedAt) / 1000;
  return {
    ...data,
    items: data.items.filter(item => item.age + elapsed <= STALE_AFTER_SECONDS),
  };
}
