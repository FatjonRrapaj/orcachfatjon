import { StyleSheet, Text, View } from 'react-native';

type Props = {
  text: string;
};

export function Pill({ text }: Props) {
  return (
    <View style={styles.pill}>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    backgroundColor: 'rgba(18, 22, 28, 0.86)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  text: {
    color: '#f4f1ea',
    fontSize: 14,
    fontWeight: '600',
  },
});
