import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Mapbox from '@rnmapbox/maps';
import clusterMock from '../mocks/clusters.json';

import { ClusterItem, Clusters } from '../components/Clusters';

const MapScreen = () => {
  const cameraRef = React.useRef<Mapbox.Camera>(null);

  const [clusters, setClusters] = useState<ClusterItem[]>(clusterMock.items);

  return (
    <View style={styles.container}>
      <Mapbox.MapView style={styles.map} styleURL={Mapbox.StyleURL.Dark}>
        <Mapbox.Camera
          ref={cameraRef}
          defaultSettings={{
            zoomLevel: 6,
            centerCoordinate: [5.0, 55.0],
          }}
        />
        <Clusters clusters={clusters} />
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
