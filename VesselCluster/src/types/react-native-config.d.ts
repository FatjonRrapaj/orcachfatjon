declare module 'react-native-config' {
  export interface NativeConfig {
    API_URL?: string;
    MAPBOX_PUBLIC_TOKEN?: string;
    START_LON?: string;
    START_LAT?: string;
    START_ZOOM?: string;
  }

  const Config: NativeConfig;
  export default Config;
}
