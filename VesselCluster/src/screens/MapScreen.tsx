import * as React from 'react';
import { View, StyleSheet } from 'react-native';

import Mapbox from '@rnmapbox/maps';

const MapScreen = () => {
  const cameraRef = React.useRef<Mapbox.Camera>(null);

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
