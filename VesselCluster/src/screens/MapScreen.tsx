import * as React from 'react';
import { View, StyleSheet } from 'react-native';

import Mapbox from '@rnmapbox/maps';

const MapScreen = () => {
  return (
    <View style={styles.container}>
      <Mapbox.MapView style={styles.map}></Mapbox.MapView>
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
