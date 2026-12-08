// import { MAX_VESSELS_PER_RESPONSE, VESSEL_MIN_ZOOM } from 'shared';
// import type { ViewportResponse } from 'shared';
import { Pill } from '../atoms/Pill';

type Props = {
  zoom: number;
  //   data: ViewportResponse | undefined;
  //   isLoading: boolean;
  //   isError: boolean;
};

export function StatusPill({
  zoom,
}: //  data, isLoading, isError
Props) {
  return (
    <Pill
      text={statusText(
        zoom,
        //  data, isLoading, isError
      )}
    />
  );
}

function statusText(
  zoom: number,
  //   data: ViewportResponse | undefined,
  //   isLoading: boolean,
  //   isError: boolean,
): string {
  //   if (isError) return "Can't reach the server";
  //   if (zoom < VESSEL_MIN_ZOOM) return 'Zoom in to see individual vessels';
  //   if (isLoading && !data) return 'Loading vessels...';
  //   if (data?.mode === 'vessels') {
  //     const extra = data.truncated
  //       ? `, showing first ${MAX_VESSELS_PER_RESPONSE}`
  //       : '';
  //     return `${data.items.length} vessels${extra}`;
  //   }
  return 'Loading vessels...';
}
