import * as React from 'react';

import { MapTemplate } from '../templates/MapTemplate';
import { VesselMap } from '../organisms/VesselMap';
import clustersJson from '../mocks/clusters.json';
import vesselsJson from '../mocks/vessels.json';

export const MapScreen = () => {
  return (
    <MapTemplate
      map={
        <VesselMap
          zoom={zoom}
          vessels={vesselsJson.items}
          clusters={clustersJson.items}
          // data={{ clusters: clustersJson, vessels: vesselsJson }}
          onIdle={setViewport}
        />
      }
    />
  );
};
