import React from 'react';
import Mapbox from '@rnmapbox/maps';
import { FeatureCollection, Point } from 'geojson';

export type VesselItem = {
  id: number;
  lon: number;
  lat: number;
  bearing: number | null;
  sog: number | null;
  name: string | null;
  age: number;
};

export const VesselLayer = ({ vessels }: { vessels: VesselItem[] }) => {
  const shape = toCollection(vessels);
  return (
    <Mapbox.ShapeSource id="vessels" shape={shape}>
      <Mapbox.SymbolLayer
        id="vessel-arrows"
        filter={['has', 'bearing']}
        // eslint-disable-next-line react-native/no-inline-styles
        style={{
          iconImage: 'vessel-arrow',
          iconRotate: ['get', 'bearing'],
          iconRotationAlignment: 'map',
          iconAllowOverlap: true,
          iconIgnorePlacement: true,
          iconSize: 0.7,
        }}
      />
      <Mapbox.CircleLayer
        id="vessel-dots"
        // the vessels without bearing should be shown as dots
        filter={['!', ['has', 'bearing']]}
        // eslint-disable-next-line react-native/no-inline-styles
        style={{
          circleRadius: 4,
          circleColor: '#f0c14a',
          circleStrokeWidth: 1,
          circleStrokeColor: '#1b1f24',
        }}
      />
    </Mapbox.ShapeSource>
  );
};

function toCollection(vessels: VesselItem[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: vessels.map(vessel => {
      const properties: { id: number; bearing?: number } = { id: vessel.id };
      if (vessel.bearing !== null) properties.bearing = vessel.bearing;
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [vessel.lon, vessel.lat] },
        properties,
      };
    }),
  };
}
