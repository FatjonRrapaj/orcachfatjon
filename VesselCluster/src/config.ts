import { Platform } from 'react-native';
import Config from 'react-native-config';

const fallbackApi =
  Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';

  function num(value: string | undefined, fallback: number): number {
    if (!value) return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

export const appConfig = {
  mapboxToken: Config.MAPBOX_PUBLIC_TOKEN || 'empty',
  apiUrl: Config.API_URL || fallbackApi,
    // Hamburg harbour. Override with START_* in .env when you want a different demo.
    startLon: num(Config.START_LON, 9.97),
    startLat: num(Config.START_LAT, 53.54),
    startZoom: num(Config.START_ZOOM, 4),
  };
};
