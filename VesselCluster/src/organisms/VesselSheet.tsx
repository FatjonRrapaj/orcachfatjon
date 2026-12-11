import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { VesselItem } from 'shared';

type Props = {
  vessel: VesselItem | null;
  onClose: () => void;
};

export function VesselSheet({ vessel, onClose }: Props) {
  const sheetRef = useRef<BottomSheet>(null);
  const insets = useSafeAreaInsets();
  const isOpen = vessel !== null;

  useEffect(() => {
    if (isOpen) sheetRef.current?.snapToIndex(0);
    else sheetRef.current?.close();
  }, [isOpen]);

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      enablePanDownToClose
      onClose={onClose}
      backgroundStyle={styles.background}
      handleIndicatorStyle={styles.handle}
    >
      <BottomSheetView
        style={[styles.content, { paddingBottom: insets.bottom + 16 }]}
      >
        {vessel ? <VesselInfo vessel={vessel} /> : null}
      </BottomSheetView>
    </BottomSheet>
  );
}

function VesselInfo({ vessel }: { vessel: VesselItem }) {
  return (
    <>
      <Text style={styles.title}>{vessel.name ?? 'Unknown vessel'}</Text>
      <Text style={styles.subtitle}>MMSI {vessel.id}</Text>
      <InfoRow label="Latitude" value={formatCoord(vessel.lat, 'N', 'S')} />
      <InfoRow label="Longitude" value={formatCoord(vessel.lon, 'E', 'W')} />
      <InfoRow
        label="Speed"
        value={vessel.sog !== null ? `${vessel.sog} kn` : '—'}
      />
      <InfoRow
        label="Course"
        value={
          vessel.bearing !== null ? `${Math.round(vessel.bearing)}°` : '—'
        }
      />
      <InfoRow label="Last update" value={formatAge(vessel.age)} />
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

function formatCoord(value: number, positive: string, negative: string) {
  return `${Math.abs(value).toFixed(5)}° ${value >= 0 ? positive : negative}`;
}

function formatAge(seconds: number) {
  if (seconds < 60) return `${seconds} s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  return `${Math.floor(seconds / 3600)} h ago`;
}

const styles = StyleSheet.create({
  background: { backgroundColor: '#ffffff' },
  handle: { backgroundColor: '#c7ccd1' },
  content: { paddingHorizontal: 20, paddingTop: 4 },
  title: { fontSize: 20, fontWeight: '700', color: '#12161c' },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 2, marginBottom: 12 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e7eb',
  },
  label: { fontSize: 15, color: '#6b7280' },
  value: { fontSize: 15, fontWeight: '600', color: '#12161c' },
});
