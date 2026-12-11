import { useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Mapbox, { MapState } from '@rnmapbox/maps';

import {
  type ViewportResponse,
  type VesselItem,
  VESSEL_MIN_ZOOM,
} from 'shared';

import { ClusterLayer } from '../organisms/ClusterLayer';
import { VesselLayer } from '../organisms/VesselLayer';

type VesselMapProps = {
  onIdle: (bounds: [number, number, number, number], zoom: number) => void;
  onVesselPress: (vessel: VesselItem) => void;
  zoom: number;
  data: ViewportResponse | undefined;
};

export const VesselMap = ({
  onIdle,
  onVesselPress,
  zoom,
  data,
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

        {data?.mode === 'clusters' ? (
          <ClusterLayer
            clusters={data.items}
            onPress={(lon, lat) => {
              cameraRef.current?.setCamera({
                centerCoordinate: [lon, lat],
                zoomLevel: zoom + 2,
                animationDuration: 500,
              });
            }}
          />
        ) : null}
        {zoom >= VESSEL_MIN_ZOOM && data?.mode === 'vessels' ? (
          <VesselLayer
            vessels={data.items}
            onPress={vessel => {
              cameraRef.current?.setCamera({
                centerCoordinate: [vessel.lon, vessel.lat],
                animationDuration: 500,
              });
              onVesselPress(vessel);
            }}
          />
        ) : null}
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
