import { useColors } from '../theme';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { LeaderboardDto, LeaderRowDto } from '../../../../packages/shared/src';
import { Chips, Empty, Loading, Page, Title, useComponentStyles, useLoad } from '../components';



const Avatar = ({ name, size, ring }: { name: string; size: number; ring?: string }) => {
  const colors = useColors();
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.navy, borderWidth: ring ? 3 : 0, borderColor: ring, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.4 }}>{name[0]?.toUpperCase()}</Text>
  </View>;
};

function Podium({ rows }: { rows: LeaderRowDto[] }) {
  const colors = useColors();
  const styles = useScreenStyles();
  const ui = useComponentStyles();
  // Ko'rinish tartibi: 2, 1, 3
  const order = [rows[1], rows[0], rows[2]];
  const medals = ['#e8a317', colors.faint, '#c0763c'];
  return (
    <View style={[ui.card, styles.podium]}>
      {order.map((row, i) => (
        <View key={i} style={styles.place}>
          {row ? (
            <>
              <Avatar name={row.name} size={row.rank === 1 ? 66 : 52} ring={medals[row.rank - 1]} />
              <Text style={styles.placeName} numberOfLines={1}>{row.name}</Text>
              <Text style={ui.muted}>{row.xp} XP</Text>
              <View style={[styles.step, { height: [86, 62, 46][row.rank - 1], backgroundColor: row.isMe ? colors.accentSoft : colors.subtle }]}>
                <Text style={[styles.stepText, { color: medals[row.rank - 1] }]}>{row.rank}</Text>
              </View>
            </>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function Row({ row }: { row: LeaderRowDto }) {
  const styles = useScreenStyles();
  const ui = useComponentStyles();
  return (
  <View style={[ui.card, ui.row, row.isMe && styles.mine]}>
    <Text style={styles.rank}>{row.rank}</Text>
    <Avatar name={row.name} size={40} />
    <View style={ui.flex}>
      <Text style={ui.cardTitle}>{row.name}{row.isMe ? ' (siz)' : ''}</Text>
      <Text style={ui.muted}>{row.tests} ta test</Text>
    </View>
    <Text style={styles.xp}>{row.xp} XP</Text>
  </View>
  );
}

export function LeadersTab() {
  const ui = useComponentStyles();
  const [period, setPeriod] = useState<LeaderboardDto['period']>('week');
  const { data, error, reload } = useLoad<LeaderboardDto>(`/my/leaderboard?period=${period}`);
  const ranked = data?.rows.filter((r) => r.xp > 0) ?? [];
  return (
    <Page onRefresh={reload}>
      <Title sub="O'quv markazingiz ichida">Reyting</Title>
      <Chips value={period} onChange={setPeriod} options={[{ value: 'week', label: 'Shu hafta' }, { value: 'month', label: 'Shu oy' }, { value: 'all', label: 'Umumiy' }]} />
      {!data ? <Loading error={error} onRetry={reload} /> : ranked.length === 0 ? (
        <Empty icon="trophy-outline" title="Hali hech kim ball to'plamagan" text="Birinchi bo'ling." />
      ) : (
        <>
          <Podium rows={ranked.slice(0, 3)} />
          {ranked.slice(3).map((row) => <Row key={row.rank} row={row} />)}
        </>
      )}
      {data && !(data.me.xp > 0 && data.rows.some((r) => r.isMe)) ? <Row row={data.me} /> : null}
      <Text style={[ui.muted, { textAlign: 'center' }]}>
        Har bir to'g'ri javob 10 XP. Har testda faqat birinchi urinish hisoblanadi.
      </Text>
    </Page>
  );
}

function useScreenStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    podium: { flexDirection: 'row', alignItems: 'flex-end', paddingBottom: 0, paddingHorizontal: 10, gap: 8 },
    place: { flex: 1, alignItems: 'center', gap: 3 },
    placeName: { fontWeight: '700', color: colors.text, fontSize: 13 },
    step: { alignSelf: 'stretch', borderTopLeftRadius: 12, borderTopRightRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
    stepText: { fontSize: 26, fontWeight: '900' },
    mine: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
    rank: { width: 26, textAlign: 'center', fontWeight: '800', color: colors.muted },
    xp: { fontWeight: '800', color: colors.text },
  }), [colors]);
}
