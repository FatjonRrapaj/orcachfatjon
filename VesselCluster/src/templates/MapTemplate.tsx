import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  map: ReactNode;
  overlay: ReactNode;
  sheet?: ReactNode;
};

export function MapTemplate({ map, overlay, sheet }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      {map}
      <View
        style={[styles.overlay, { top: insets.top + 12 }]}
        pointerEvents="none"
      >
        {overlay}
      </View>
      {sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0e141b' },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});
