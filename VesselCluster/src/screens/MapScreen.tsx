import * as React from 'react';

import { MapTemplate } from '../templates/MapTemplate';
import { VesselMap } from '../organisms/VesselMap';

import { useVessels } from '../api/useVessels';
import { useViewport } from '../store/viewport';
import { StatusPill } from '../molecules/StatusPill';

export const MapScreen = () => {
  const zoom = useViewport(s => s.zoom);
  const setViewport = useViewport(s => s.setViewport);
  const query = useVessels();
  return (
    <MapTemplate
      map={<VesselMap zoom={zoom} data={query.data} onIdle={setViewport} />}
      overlay={
        <StatusPill
          zoom={zoom}
          data={query.data}
          isLoading={query.isLoading}
          isError={query.isError}
        />
      }
    />
  );
};
