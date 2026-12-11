import Mapbox from '@rnmapbox/maps';
import { FeatureCollection, Point } from 'geojson';

import { type ClusterItem } from 'shared';

export const ClusterLayer = ({
  clusters,
  onPress,
}: {
  clusters: ClusterItem[];
  onPress: (lon: number, lat: number) => void;
}) => {
  const shape = toCollection(clusters);
  return (
    <Mapbox.ShapeSource
      id="clusters"
      shape={shape}
      onPress={event => {
        const feature = event.features[0];
        if (!feature || feature.geometry.type !== 'Point') return;
        const lon = feature.geometry.coordinates[0];
        const lat = feature.geometry.coordinates[1];
        if (lon === undefined || lat === undefined) return;
        onPress(lon, lat);
      }}
    >
      <Mapbox.CircleLayer
        id="cluser-circles"
        // eslint-disable-next-line react-native/no-inline-styles
        style={{
          circleColor: '#3d7ea6',
          circleOpacity: 0.85,
          circleStrokeWidth: 1,
          circleStrokeColor: '#d7e8f2',
          circleRadius: ['step', ['get', 'count'], 14, 10, 18, 50, 24, 200, 30],
        }}
      />
      <Mapbox.SymbolLayer
        id="cluster-labels"
        filter={['>', ['get', 'count'], 1]}
        // eslint-disable-next-line react-native/no-inline-styles
        style={{
          textField: ['to-string', ['get', 'count']],
          textSize: 12,
          textColor: '#f4f1ea',
          textAllowOverlap: true,
          textIgnorePlacement: true,
        }}
      />
    </Mapbox.ShapeSource>
  );
};

function toCollection(clusters: ClusterItem[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: clusters.map((cluster, index) => ({
      type: 'Feature',
      id: index,
      geometry: { type: 'Point', coordinates: [cluster.lon, cluster.lat] },
      properties: { count: cluster.count },
    })),
  };
}
