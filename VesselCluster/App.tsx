/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import { StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Mapbox from '@rnmapbox/maps';
import { appConfig } from './src/config';
import { MapScreen } from './src/screens/MapScreen';

function App() {
  console.log('appConfig.mapboxToken', appConfig.mapboxToken);
  Mapbox.setAccessToken(appConfig.mapboxToken);
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <MapScreen />
    </SafeAreaProvider>
  );
}

export default App;
