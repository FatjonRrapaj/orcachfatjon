export type Bbox = [
  minLon: number,
  minLat: number,
  maxLon: number,
  maxLat: number
];

export type VesselItem = {
  id: number;
  lon: number;
  lat: number;
  bearing: number | null;
  sog: number | null;
  name: string | null;
  age: number;
};

export type ClusterItem = {
  lon: number;
  lat: number;
  count: number;
};

export type VesselsResponse = {
  mode: "vessels";
  items: VesselItem[];
  truncated: boolean;
};

export type ClustersResponse = {
  mode: "clusters";
  items: ClusterItem[];
};

export type ViewportResponse = VesselsResponse | ClustersResponse;
