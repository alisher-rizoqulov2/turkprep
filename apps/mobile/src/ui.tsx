import { useColors } from './theme';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  const styles = useUiStyles();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} autoCapitalize="none" autoCorrect={false} accessibilityLabel={label} {...props} />
    </View>
  );
}

/** Amalni bajarish davomida tugmani to'sadi va xatoni ko'rsatadi */
export function ActionButton(props: { title: string; onPress: () => Promise<void>; secondary?: boolean }) {
  const colors = useColors();
  const styles = useUiStyles();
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
          ? <ActivityIndicator color={props.secondary ? colors.text : '#fff'} />
          : <Text style={[styles.buttonText, props.secondary && styles.secondaryText]}>{props.title}</Text>}
      </Pressable>
    </View>
  );
}

export function useUiStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    flex: { flex: 1 },
    gap: { gap: 14 },
    list: { padding: 18, gap: 14 },
    section: { fontSize: 18, fontWeight: '700', color: colors.text },
    card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, gap: 8, borderWidth: 1, borderColor: colors.line },
    cardTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
    cardMeta: { fontSize: 13, color: colors.muted },
    cardAction: { fontSize: 15, fontWeight: '700', color: colors.accent },
    cardDone: { color: colors.green },
    wrong: { color: colors.danger },
    passage: { fontSize: 16, lineHeight: 25, color: colors.text },
    prompt: { fontSize: 16, fontWeight: '600', color: colors.text },
    option: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 13 },
    optionPicked: { borderColor: colors.accent, backgroundColor: '#fdecee' },
    optionRight: { borderColor: colors.green, backgroundColor: colors.greenSoft },
    optionWrong: { borderColor: colors.accent, backgroundColor: '#fdecee' },
    optionText: { fontSize: 15, color: colors.text },
    optionTextPicked: { fontWeight: '700' },
    examBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 12, backgroundColor: '#141a2a' },
    barLink: { color: '#fff', fontSize: 15 },
    barText: { color: '#a9b1c6', fontSize: 15 },
    barClock: { color: '#fff', fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
    barUrgent: { color: '#ff8087' },
    scoreBox: { backgroundColor: '#141a2a', borderRadius: 16, padding: 24, alignItems: 'center' },
    score: { color: '#fff', fontSize: 40, fontWeight: '800' },
    scoreSub: { color: '#a9b1c6', fontSize: 15 },
    essay: { minHeight: 260, textAlignVertical: 'top', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, fontSize: 16, lineHeight: 24, color: colors.text },
    screen: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 14, backgroundColor: colors.bg },
    title: { fontSize: 28, fontWeight: '700', color: colors.text },
    text: { fontSize: 16, color: colors.muted },
    field: { gap: 6 },
    label: { fontSize: 14, color: colors.muted },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, fontSize: 16, backgroundColor: colors.card, color: colors.text },
    button: { backgroundColor: colors.action, borderRadius: 10, padding: 15, alignItems: 'center' },
    secondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
    busy: { opacity: 0.6 },
    buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
    secondaryText: { color: colors.text },
    error: { color: colors.danger, backgroundColor: colors.accentSoft, padding: 10, borderRadius: 8, marginBottom: 10 },
  }), [colors]);
}
