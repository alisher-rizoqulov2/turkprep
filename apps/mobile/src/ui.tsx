import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} autoCapitalize="none" autoCorrect={false} accessibilityLabel={label} {...props} />
    </View>
  );
}

/** Amalni bajarish davomida tugmani to'sadi va xatoni ko'rsatadi */
export function ActionButton(props: { title: string; onPress: () => Promise<void>; secondary?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function press() {
    setBusy(true);
    setError('');
    try {
      await props.onPress();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      <Pressable
        style={[styles.button, props.secondary && styles.secondary, busy && styles.busy]}
        onPress={press}
        disabled={busy}
        accessibilityRole="button"
      >
        {busy
          ? <ActivityIndicator color={props.secondary ? '#1d1d22' : '#fff'} />
          : <Text style={[styles.buttonText, props.secondary && styles.secondaryText]}>{props.title}</Text>}
      </Pressable>
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f4f5f8' },
  flex: { flex: 1 },
  gap: { gap: 14 },
  list: { padding: 18, gap: 14 },
  section: { fontSize: 18, fontWeight: '700', color: '#171a24' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 8, borderWidth: 1, borderColor: '#e7e8ee' },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#171a24' },
  cardMeta: { fontSize: 13, color: '#6b7185' },
  cardAction: { fontSize: 15, fontWeight: '700', color: '#d6313a' },
  cardDone: { color: '#137a45' },
  wrong: { color: '#a3141a' },
  passage: { fontSize: 16, lineHeight: 25, color: '#171a24' },
  prompt: { fontSize: 16, fontWeight: '600', color: '#171a24' },
  option: { borderWidth: 1, borderColor: '#d3d5df', borderRadius: 10, padding: 13 },
  optionPicked: { borderColor: '#d6313a', backgroundColor: '#fdecee' },
  optionRight: { borderColor: '#137a45', backgroundColor: '#e5f5ec' },
  optionWrong: { borderColor: '#d6313a', backgroundColor: '#fdecee' },
  optionText: { fontSize: 15, color: '#171a24' },
  optionTextPicked: { fontWeight: '700' },
  examBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 12, backgroundColor: '#141a2a' },
  barLink: { color: '#fff', fontSize: 15 },
  barText: { color: '#a9b1c6', fontSize: 15 },
  barClock: { color: '#fff', fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  barUrgent: { color: '#ff8087' },
  scoreBox: { backgroundColor: '#141a2a', borderRadius: 16, padding: 24, alignItems: 'center' },
  score: { color: '#fff', fontSize: 40, fontWeight: '800' },
  scoreSub: { color: '#a9b1c6', fontSize: 15 },
  essay: { minHeight: 260, textAlignVertical: 'top', backgroundColor: '#fff', borderWidth: 1, borderColor: '#d3d5df', borderRadius: 14, padding: 14, fontSize: 16, lineHeight: 24, color: '#171a24' },
  screen: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 14, backgroundColor: '#f7f7f9' },
  title: { fontSize: 28, fontWeight: '700', color: '#1d1d22' },
  text: { fontSize: 16, color: '#55555e' },
  field: { gap: 6 },
  label: { fontSize: 14, color: '#55555e' },
  input: { borderWidth: 1, borderColor: '#c9c9d1', borderRadius: 10, padding: 12, fontSize: 16, backgroundColor: '#fff', color: '#1d1d22' },
  button: { backgroundColor: '#c2272d', borderRadius: 10, padding: 15, alignItems: 'center' },
  secondary: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#c9c9d1' },
  busy: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  secondaryText: { color: '#1d1d22' },
  error: { color: '#a3141a', backgroundColor: '#fdecec', padding: 10, borderRadius: 8, marginBottom: 10 },
});
