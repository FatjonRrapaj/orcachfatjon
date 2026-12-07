import Mapbox from '@rnmapbox/maps';
import { FeatureCollection, Point } from 'geojson';
export type ClusterItem = {
  lon: number;
  lat: number;
  count: number;
};

export const Clusters = ({ clusters }: { clusters: ClusterItem[] }) => {
  const shape = toCollection(clusters);
  return (
    <Mapbox.ShapeSource id="clusters" shape={shape}>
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
