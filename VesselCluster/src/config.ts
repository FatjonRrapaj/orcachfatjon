import Config from 'react-native-config';

export const appConfig = {
  mapboxToken: Config.MAPBOX_PUBLIC_TOKEN || 'empty',
};
