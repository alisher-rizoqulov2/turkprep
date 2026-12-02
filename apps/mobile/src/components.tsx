import { useColors } from './theme';
import { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, ReactNode, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from './api';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const Icon = Ionicons;

/** GET so'rovi: ma'lumot, xato va qayta yuklash */
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    try {
      setData(await api<T>('GET', path));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [path]);
  useEffect(() => {
    setData(null);
    void reload();
  }, [reload]);
  return { data, error, reload };
}

/** Bo'lim sahifasi: pastga tortib yangilash bilan */
export function Page({ children, onRefresh }: { children: ReactNode; onRefresh?: () => Promise<unknown> }) {
  const ui = useComponentStyles();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await onRefresh?.();
    setRefreshing(false);
  };
  return (
    <ScrollView
      contentContainerStyle={ui.page}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export const Title = ({ children, sub }: { children: ReactNode; sub?: string }) => {
  const ui = useComponentStyles();
  return (
  <View>
    <Text style={ui.title}>{children}</Text>
    {sub ? <Text style={ui.muted}>{sub}</Text> : null}
  </View>
);
};

export function Section(props: { title: string; action?: string; onAction?: () => void }) {
  const ui = useComponentStyles();
  return (
    <View style={ui.sectionRow}>
      <Text style={ui.section}>{props.title}</Text>
      {props.action ? (
        <Pressable onPress={props.onAction} accessibilityRole="button" hitSlop={10}>
          <Text style={ui.link}>{props.action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function IconBubble({ name, tint, background, size = 44 }: { name: IconName; tint: string; background: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: background, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size / 2} color={tint} />
    </View>
  );
}

export function Badge({ label, tone = 'plain' }: { label: string; tone?: 'plain' | 'green' | 'amber' | 'red' }) {
  const colors = useColors();
  const ui = useComponentStyles();
  const [background, color] = {
    plain: [colors.subtle, colors.muted],
    green: [colors.greenSoft, colors.green],
    amber: [colors.amberSoft, colors.amber],
    red: [colors.accentSoft, colors.accent],
  }[tone];
  return (
    <View style={[ui.badge, { backgroundColor: background }]}>
      <Text style={[ui.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export const Bar = ({ percent, color }: { percent: number; color?: string }) => {
  const colors = useColors();
  const ui = useComponentStyles();
  return (
  <View style={ui.bar}>
    <View style={{ width: `${Math.min(100, Math.max(0, percent))}%`, backgroundColor: color ?? colors.accent, height: '100%', borderRadius: 99 }} />
  </View>
);
};

export function Chips<T extends string>(props: {
  value: T;
  options: { value: T; label: string; icon?: IconName; count?: number }[];
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  const ui = useComponentStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ui.chips} style={ui.chipsScroll}>
      {props.options.map((o) => {
        const active = o.value === props.value;
        return (
          <Pressable key={o.value} style={[ui.chip, active && ui.chipActive]} onPress={() => props.onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: active }}>
            {o.icon ? <Icon name={o.icon} size={16} color={active ? '#fff' : colors.muted} /> : null}
            <Text style={[ui.chipText, active && ui.chipTextActive]}>{o.label}</Text>
            {o.count !== undefined ? <Text style={[ui.chipCount, active && ui.chipTextActive]}>{o.count}</Text> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  const colors = useColors();
  const ui = useComponentStyles();
  return (
    <View style={[ui.card, ui.empty]}>
      <IconBubble name={icon} tint={colors.muted} background="#eef0f6" size={56} />
      <Text style={ui.cardTitle}>{title}</Text>
      {text ? <Text style={[ui.muted, { textAlign: 'center' }]}>{text}</Text> : null}
    </View>
  );
}

export function Loading({ error, onRetry }: { error: string; onRetry?: () => void }) {
  const colors = useColors();
  const ui = useComponentStyles();
  if (!error) return <ActivityIndicator size="large" color={colors.accent} style={{ marginVertical: 30 }} />;
  return (
    <Pressable style={[ui.card, ui.empty]} onPress={onRetry} accessibilityRole="button">
      <Text style={{ color: colors.accent, textAlign: 'center' }}>{error}</Text>
      {onRetry ? <Text style={ui.link}>Qayta urinish</Text> : null}
    </Pressable>
  );
}

export const formatDate = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}.${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

export function useComponentStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    page: { padding: 16, paddingBottom: 28, gap: 14 },
    title: { fontSize: 26, fontWeight: '800', color: colors.text },
    muted: { fontSize: 13.5, color: colors.muted },
    link: { fontSize: 14, fontWeight: '700', color: colors.accent },
    section: { fontSize: 18, fontWeight: '800', color: colors.text },
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
    card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.line, gap: 8 },
    cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    flex: { flex: 1 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    half: { flexBasis: '47%', flexGrow: 1 },
    badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99 },
    badgeText: { fontSize: 12, fontWeight: '700' },
    bar: { height: 8, borderRadius: 99, backgroundColor: colors.subtle, overflow: 'hidden' },
    chipsScroll: { flexGrow: 0, marginHorizontal: -16 },
    chips: { gap: 8, paddingHorizontal: 16 },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 99, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
    chipActive: { backgroundColor: colors.action, borderColor: colors.accent },
    chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
    chipTextActive: { color: '#fff' },
    chipCount: { fontSize: 12, fontWeight: '700', color: colors.faint },
    empty: { alignItems: 'center', paddingVertical: 28 },
  }), [colors]);
}
