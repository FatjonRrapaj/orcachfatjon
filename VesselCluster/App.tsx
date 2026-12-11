import { useEffect } from 'react';
import { StatusBar, useColorScheme, AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Mapbox from '@rnmapbox/maps';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import { appConfig } from './src/config';
import { MapScreen } from './src/screens/MapScreen';

const queryClient = new QueryClient();
Mapbox.setAccessToken(appConfig.mapboxToken);

function App() {
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      focusManager.setFocused(state === 'active');
    });
    return () => sub.remove();
  }, []);
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
        <MapScreen />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export default App;
