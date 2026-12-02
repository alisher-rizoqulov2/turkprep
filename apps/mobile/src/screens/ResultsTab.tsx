import { useColors } from '../theme';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { OverviewDto } from '../../../../packages/shared/src';
import { Badge, Bar, Chips, Empty, formatDate, IconBubble, Loading, Page, Title, useComponentStyles, useLoad } from '../components';
import type { Open } from '../navigation';
import { SKILLS } from '../skills';

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

/** Oxirgi 5 hafta, dushanbadan boshlab. Sanalar serverdagi Toshkent kuni bo'yicha. */
function calendar(today: string): (string | null)[][] {
  const end = Date.parse(`${today}T00:00:00Z`);
  const monday = end - ((new Date(end).getUTCDay() + 6) % 7) * DAY_MS;
  return Array.from({ length: 5 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const time = monday - (4 - week) * 7 * DAY_MS + day * DAY_MS;
      return time > end ? null : new Date(time).toISOString().slice(0, 10);
    }));
}

function Analytics({ data }: { data: OverviewDto }) {
  const styles = useScreenStyles();
  const ui = useComponentStyles();
  const active = new Set(data.activeDays);
  const recent = data.history.slice(0, 10).reverse();
  const average = data.averagePercent;
  return (
    <>
      <View style={[ui.card, ui.row, { gap: 18 }]}>
        <View style={styles.circle}>
          <Text style={styles.circleValue}>{average === null ? '—' : `${average}%`}</Text>
        </View>
        <View style={[ui.flex, { gap: 4 }]}>
          <Text style={ui.cardTitle}>O'rtacha natija</Text>
          <Text style={ui.muted}>Barcha topshirilgan testlardagi to'g'ri javoblar ulushi.</Text>
        </View>
      </View>
      <View style={ui.grid}>
        {[['Topshirilgan', data.completed], ['Ketma-ket kun', data.streakDays], ['XP', data.xp]].map(([label, value]) => (
          <View key={label} style={[ui.card, ui.flex, styles.mini]}>
            <Text style={styles.miniValue}>{value}</Text>
            <Text style={[ui.muted, { textAlign: 'center' }]}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={ui.card}>
        <Text style={ui.cardTitle}>Ko'nikmalar</Text>
        {SKILLS.slice(0, 4).map((s) => {
          // So'nggi 50 ta natija bo'yicha
          const own = data.history.filter((h) => h.skill === s.id);
          const total = own.reduce((n, h) => n + h.total, 0);
          const value = total ? Math.round((own.reduce((n, h) => n + h.score, 0) / total) * 100) : null;
          return (
            <View key={s.id} style={{ gap: 5 }}>
              <View style={styles.between}>
                <Text style={styles.skill}>{s.label}</Text>
                <Text style={ui.muted}>{!s.ready ? 'tez kunda' : value === null ? '—' : `${value}%`}</Text>
              </View>
              <Bar percent={value ?? 0} color={s.tint} />
            </View>
          );
        })}
      </View>

      <View style={ui.card}>
        <Text style={ui.cardTitle}>Natijalar o'sishi</Text>
        <Text style={ui.muted}>Oxirgi {recent.length || 10} ta test</Text>
        {recent.length === 0 ? <Text style={ui.muted}>Hali ma'lumot yo'q.</Text> : (
          <View style={styles.chart}>
            {recent.map((h, i) => {
              const value = Math.round((h.score / h.total) * 100);
              return (
                <View key={i} style={styles.column}>
                  <Text style={styles.columnValue}>{value}</Text>
                  <View style={[styles.columnBar, { height: Math.max(4, value) }]} />
                </View>
              );
            })}
          </View>
        )}
      </View>

      <View style={ui.card}>
        <View style={styles.between}>
          <Text style={ui.cardTitle}>Mashq kunlari</Text>
          <Text style={ui.muted}>Oxirgi 5 hafta</Text>
        </View>
        <View style={styles.week}>
          {WEEKDAYS.map((d) => <Text key={d} style={styles.weekday}>{d}</Text>)}
        </View>
        {calendar(data.today).map((week, i) => (
          <View key={i} style={styles.week}>
            {week.map((day, j) => (
              <View key={j} style={[styles.day, !day && styles.dayFuture, day && active.has(day) && styles.dayActive, day === data.today && styles.dayToday]}>
                <Text style={[styles.dayText, day && active.has(day) && styles.dayTextActive]}>{day ? Number(day.slice(8)) : ''}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </>
  );
}

export function ResultsTab({ open }: { open: Open }) {
  const colors = useColors();
  const ui = useComponentStyles();
  const { data, error, reload } = useLoad<OverviewDto>('/my/overview');
  const [view, setView] = useState<'history' | 'analytics'>('history');
  return (
    <Page onRefresh={reload}>
      <Title sub="Siz ishlagan testlar va tahlil">Natijalarim</Title>
      <Chips value={view} onChange={setView} options={[{ value: 'history', label: 'Tarix', icon: 'time-outline' }, { value: 'analytics', label: 'Tahlil', icon: 'stats-chart-outline' }]} />
      {!data ? <Loading error={error} onRetry={reload} /> : view === 'analytics' ? <Analytics data={data} /> : data.history.length === 0 ? (
        <Empty icon="clipboard-outline" title="Hali natija yo'q" text="Mashqlar bo'limidan birinchi testni ishlang." />
      ) : data.history.map((h, i) => {
        const value = Math.round((h.score / h.total) * 100);
        const look = SKILLS.find((s) => s.id === h.skill)!;
        return (
          <Pressable key={i} style={ui.card} onPress={() => open({ kind: h.kind, id: h.refId, done: true })} accessibilityRole="button">
            <View style={ui.row}>
              <IconBubble name={look.icon} tint={look.tint} background={look.soft} />
              <View style={[ui.flex, { gap: 3 }]}>
                <Text style={ui.cardTitle}>{h.title}</Text>
                <Text style={ui.muted}>{h.level} · {formatDate(h.submittedAt)}</Text>
              </View>
              <Badge label={`${h.score}/${h.total}`} tone={value >= 60 ? 'green' : 'amber'} />
            </View>
            <Bar percent={value} color={value >= 60 ? colors.green : colors.amber} />
            <Text style={ui.muted}>{h.kind === 'assignment' ? 'Vazifa' : 'Mashq'} · {value}%</Text>
          </Pressable>
        );
      })}
    </Page>
  );
}

function useScreenStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    circle: { width: 92, height: 92, borderRadius: 46, borderWidth: 8, borderColor: colors.greenSoft, alignItems: 'center', justifyContent: 'center' },
    circleValue: { fontSize: 20, fontWeight: '900', color: colors.green },
    mini: { alignItems: 'center', paddingHorizontal: 6, gap: 2 },
    miniValue: { fontSize: 22, fontWeight: '900', color: colors.text },
    between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    skill: { fontWeight: '700', color: colors.text },
    chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 130, marginTop: 4 },
    column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4, maxWidth: 40 },
    columnBar: { alignSelf: 'stretch', backgroundColor: colors.action, borderRadius: 6 },
    columnValue: { fontSize: 10, color: colors.muted },
    week: { flexDirection: 'row', gap: 6 },
    weekday: { flex: 1, textAlign: 'center', fontSize: 11, color: colors.faint },
    day: { flex: 1, aspectRatio: 1, borderRadius: 9, backgroundColor: colors.subtle, alignItems: 'center', justifyContent: 'center' },
    dayFuture: { backgroundColor: 'transparent' },
    dayActive: { backgroundColor: colors.green },
    dayToday: { borderWidth: 2, borderColor: colors.accent },
    dayText: { fontSize: 11, color: colors.muted },
    dayTextActive: { color: '#fff', fontWeight: '800' },
  }), [colors]);
}
