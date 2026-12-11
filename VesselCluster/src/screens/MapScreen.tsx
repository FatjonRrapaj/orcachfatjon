import * as React from 'react';

import type { VesselItem } from 'shared';

import { MapTemplate } from '../templates/MapTemplate';
import { VesselMap } from '../organisms/VesselMap';
import { VesselSheet } from '../organisms/VesselSheet';

import { useVessels } from '../api/useVessels';
import { useViewport } from '../store/viewport';
import { StatusPill } from '../molecules/StatusPill';

export const MapScreen = () => {
  const zoom = useViewport(s => s.zoom);
  const setViewport = useViewport(s => s.setViewport);
  const query = useVessels();
  const [selected, setSelected] = React.useState<VesselItem | null>(null);

  // Keep the sheet in sync with polling; fall back to the tapped snapshot when
  // the vessel is no longer in the current response (e.g. zoomed out to clusters).
  const liveSelected =
    selected && query.data?.mode === 'vessels'
      ? query.data.items.find(v => v.id === selected.id) ?? selected
      : selected;

  return (
    <MapTemplate
      map={
        <VesselMap
          zoom={zoom}
          data={query.data}
          onIdle={setViewport}
          onVesselPress={setSelected}
        />
      }
      overlay={
        <StatusPill
          zoom={zoom}
          data={query.data}
          isLoading={query.isLoading}
          isError={query.isError}
        />
      }
      sheet={
        <VesselSheet vessel={liveSelected} onClose={() => setSelected(null)} />
      }
    />
  );
};
