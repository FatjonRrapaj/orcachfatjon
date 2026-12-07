import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Mapbox from '@rnmapbox/maps';

import clusterMock from '../mocks/clusters.json';
import vesselMock from '../mocks/vessels.json';

import { ClusterItem, Clusters } from '../components/Clusters';
import { VesselItem, Vessels } from '../components/Vessels';

const VESSEL_MIN_ZOOM = 12;
const zoom = 4; //TODO: this has to be updated to the actual zoom level

const MapScreen = () => {
  const cameraRef = React.useRef<Mapbox.Camera>(null);

  const [clusters] = useState<ClusterItem[]>(clusterMock.items);
  const [vessels] = useState<VesselItem[]>(vesselMock.items);
  return (
    <View style={styles.container}>
      <Mapbox.MapView
        scaleBarEnabled={false}
        compassEnabled
        style={styles.map}
        styleURL={Mapbox.StyleURL.Dark}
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

        <Clusters
          clusters={clusters}
          onPress={(lon, lat) => {
            cameraRef.current?.setCamera({
              centerCoordinate: [lon, lat],
              zoomLevel: zoom + 2,
              animationDuration: 500,
            });
          }}
        />
        {zoom >= VESSEL_MIN_ZOOM && <Vessels vessels={vessels} />}
      </Mapbox.MapView>
    </View>
  );
};

export default MapScreen;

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
