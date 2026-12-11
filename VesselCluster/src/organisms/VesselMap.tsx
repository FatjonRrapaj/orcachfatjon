import { useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Mapbox, { MapState } from '@rnmapbox/maps';

import { type ClusterItem, type VesselItem, VESSEL_MIN_ZOOM } from 'shared';

import { ClusterLayer } from '../organisms/ClusterLayer';
import { VesselLayer } from '../organisms/VesselLayer';

const VESSEL_MIN_ZOOM = 12;

type VesselMapProps = {
  onIdle: (bounds: [number, number, number, number], zoom: number) => void;
  zoom: number;
  clusters: ClusterItem[];
  vessels: VesselItem[];
};

export const VesselMap = ({
  onIdle,
  zoom,
  clusters,
  vessels,
}: VesselMapProps) => {
  const cameraRef = useRef<Mapbox.Camera>(null);

  return (
    <View style={styles.container}>
      <Mapbox.MapView
        scaleBarEnabled={false}
        compassEnabled
        style={styles.map}
        styleURL={Mapbox.StyleURL.Dark}
        onMapIdle={(state: MapState) => {
          const { ne, sw } = state.properties.bounds;
          const minLon = sw[0];
          const minLat = sw[1];
          const maxLon = ne[0];
          const maxLat = ne[1];
          if (
            minLon === undefined ||
            minLat === undefined ||
            maxLon === undefined ||
            maxLat === undefined
          ) {
            return;
          }
          onIdle([minLon, minLat, maxLon, maxLat], state.properties.zoom);
        }}
      >
        <Mapbox.Camera
          ref={cameraRef}
          defaultSettings={{
            zoomLevel: 6,
            centerCoordinate: [5.0, 55.0],
          }}
        />
        <Mapbox.Images
          images={{
            'vessel-arrow': require('../assets/vessel-arrow.png'),
          }}
        />

        <ClusterLayer
          clusters={clusters}
          onPress={(lon, lat) => {
            cameraRef.current?.setCamera({
              centerCoordinate: [lon, lat],
              zoomLevel: zoom + 2,
              animationDuration: 500,
            });
          }}
        />
        {zoom >= VESSEL_MIN_ZOOM && <VesselLayer vessels={vessels} />}
      </Mapbox.MapView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    flex: 1,
  },
  map: {
    width: '100%',
    height: '100%',
  },
});
