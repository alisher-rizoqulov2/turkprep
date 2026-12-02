import { useColors } from '../theme';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MeDto, MyAssignmentDto, OverviewDto } from '../../../../packages/shared/src';
import { Badge, Bar, Empty, formatDate, Icon, IconBubble, Loading, Page, Section, useComponentStyles, useLoad } from '../components';
import type { Open, TabId } from '../navigation';
import { Skill, SKILLS } from '../skills';

export function HomeTab(props: { me: MeDto; open: Open; goTab: (tab: TabId) => void; goPractice: (skill: Skill) => void }) {
  const colors = useColors();
  const styles = useScreenStyles();
  const ui = useComponentStyles();
  const overview = useLoad<OverviewDto>('/my/overview');
  const assignments = useLoad<MyAssignmentDto[]>('/my/assignments');
  const data = overview.data;
  const pending = assignments.data?.filter((a) => a.status !== 'done' && !a.isOverdue) ?? [];
  // Topshirilgan, lekin o'qituvchi hali baholamagan yozma ishlar tarixda ko'rinmaydi
  const waiting = assignments.data?.filter((a) => (a.skill === 'yazma' || a.skill === 'konusma') && a.status === 'done' && a.score === null) ?? [];
  const firstName = props.me.fullName.split(' ')[0];

  return (
    <Page onRefresh={() => Promise.all([overview.reload(), assignments.reload()])}>
      <View style={styles.top}>
        <View style={ui.row}>
          <View style={styles.logo}><Text style={styles.logoText}>T</Text></View>
          <View>
            <Text style={styles.brand}>TurkPrep</Text>
            <Text style={ui.muted}>{props.me.center?.name}</Text>
          </View>
        </View>
        <View style={styles.streak}>
          <Icon name="flame" size={16} color={colors.accent} />
          <Text style={styles.streakText}>{data?.streakDays ?? 0}</Text>
        </View>
      </View>

      <View style={styles.hero}>
        <View style={styles.heroRing} />
        <Text style={styles.heroTitle}>Merhaba,{'\n'}{firstName}! 👋</Text>
        <Text style={styles.heroText}>
          {pending.length ? `Sizda ${pending.length} ta bajarilmagan vazifa bor.` : 'Bugun bitta matn o\'qib, mashq qiling.'}
        </Text>
        <Pressable style={styles.heroButton} onPress={() => props.goPractice('okuma')} accessibilityRole="button">
          <Text style={styles.heroButtonText}>Mashq qilish</Text>
          <Icon name="play" size={15} color="#fff" />
        </Pressable>
        <View style={styles.heroStats}>
          {[
            [data?.averagePercent == null ? '—' : `${data.averagePercent}%`, "O'rtacha"],
            [String(data?.completed ?? 0), 'Topshirilgan'],
            [String(data?.xp ?? 0), 'XP'],
          ].map(([value, label]) => (
            <View key={label} style={styles.heroStat}>
              <Text style={styles.heroValue}>{value}</Text>
              <Text style={styles.heroLabel}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      {!data ? <Loading error={overview.error} onRetry={overview.reload} /> : null}

      {pending.length > 0 ? <Section title="Vazifalarim" /> : null}
      {pending.map((a) => (
        <Pressable
          key={a.id}
          style={[ui.card, ui.row, styles.task, a.isUpcoming && styles.waiting]}
          disabled={a.isUpcoming}
          onPress={() => props.open({ kind: 'assignment', id: a.id, done: false })}
          accessibilityRole="button"
        >
          <IconBubble name={a.kind === 'exam' ? 'ribbon-outline' : 'clipboard-outline'} tint={colors.accent} background={colors.accentSoft} />
          <View style={[ui.flex, { gap: 3 }]}>
            <Text style={ui.cardTitle}>{a.title}</Text>
            {a.kind === 'exam' ? <Badge label="IMTIHON" tone="red" /> : null}
            <Text style={ui.muted}>{a.skill === 'konusma' ? 'Konuşma' : a.skill === 'yazma' ? 'Yozma ish' : `${a.skill === 'dinleme' ? 'Tinglash · ' : ''}${a.questionCount} savol`} · {a.durationMin} daqiqa{a.dueAt ? ` · ${formatDate(a.dueAt)} gacha` : ''}</Text>
            {a.isUpcoming && a.opensAt ? <Badge label={`${formatDate(a.opensAt)} da ochiladi`} tone="amber" /> : null}
            {a.status === 'started' ? <Badge label="Davom ettiring" tone="amber" /> : null}
          </View>
          <Icon name="chevron-forward" size={20} color={colors.faint} />
        </Pressable>
      ))}
      {assignments.error ? <Loading error={assignments.error} onRetry={assignments.reload} /> : null}

      {waiting.length > 0 ? <Section title="Tekshirilmoqda" /> : null}
      {waiting.map((a) => (
        <Pressable key={a.id} style={[ui.card, ui.row]} onPress={() => props.open({ kind: 'assignment', id: a.id, done: true })} accessibilityRole="button">
          <IconBubble name="create-outline" tint={colors.amber} background={colors.amberSoft} />
          <View style={[ui.flex, { gap: 3 }]}>
            <Text style={ui.cardTitle}>{a.title}</Text>
            <Text style={ui.muted}>Topshirildi, baho kutilmoqda</Text>
          </View>
          <Icon name="chevron-forward" size={20} color={colors.faint} />
        </Pressable>
      ))}

      <Section title="Tezkor kirish" />
      <View style={ui.grid}>
        {SKILLS.slice(0, 4).map((s) => (
          <Pressable key={s.id} style={[ui.card, ui.half]} onPress={() => props.goPractice(s.id)} accessibilityRole="button">
            <IconBubble name={s.icon} tint={s.tint} background={s.soft} />
            <Text style={ui.cardTitle}>{s.label}</Text>
            <Text style={ui.muted}>{s.ready ? s.hint : 'Tez kunda'}</Text>
          </Pressable>
        ))}
      </View>

      <Section title="Haftalik maqsad" />
      <View style={ui.card}>
        <View style={ui.row}>
          <IconBubble name="flag-outline" tint={colors.green} background={colors.greenSoft} />
          <View style={[ui.flex, { gap: 6 }]}>
            <Text style={ui.cardTitle}>{data?.weekCompleted ?? 0} / {data?.weekGoal ?? 3} test</Text>
            <Bar percent={((data?.weekCompleted ?? 0) / (data?.weekGoal || 3)) * 100} color={colors.green} />
          </View>
        </View>
        <Text style={ui.muted}>
          {data && data.weekCompleted >= data.weekGoal ? 'Bu haftalik maqsad bajarildi. Zo\'r!' : `Yana ${Math.max(0, (data?.weekGoal ?? 3) - (data?.weekCompleted ?? 0))} ta test qoldi.`}
        </Text>
      </View>

      <Section title="So'nggi natijalar" action="Hammasi" onAction={() => props.goTab('results')} />
      {data && data.history.length === 0 ? <Empty icon="document-text-outline" title="Hali natija yo'q" text="Birinchi testni ishlang." /> : null}
      {data?.history.slice(0, 3).map((h, i) => (
        <Pressable key={i} style={[ui.card, ui.row]} onPress={() => props.open({ kind: h.kind, id: h.refId, done: true })} accessibilityRole="button">
          <View style={ui.flex}>
            <Text style={ui.cardTitle}>{h.title}</Text>
            <Text style={ui.muted}>{formatDate(h.submittedAt)} · {h.kind === 'assignment' ? 'Vazifa' : 'Mashq'}</Text>
          </View>
          <Badge label={`${h.score}/${h.total}`} tone={h.score / h.total >= 0.6 ? 'green' : 'amber'} />
        </Pressable>
      ))}

      <Pressable style={[ui.card, ui.row]} onPress={() => props.goTab('leaders')} accessibilityRole="button">
        <IconBubble name="trophy-outline" tint={colors.amber} background={colors.amberSoft} />
        <View style={ui.flex}>
          <Text style={ui.cardTitle}>Reyting</Text>
          <Text style={ui.muted}>Markazingizdagi o'rningiz</Text>
        </View>
        <Icon name="chevron-forward" size={20} color={colors.faint} />
      </Pressable>
    </Page>
  );
}

function useScreenStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    logo: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
    logoText: { color: '#fff', fontWeight: '900', fontSize: 20 },
    brand: { fontSize: 18, fontWeight: '800', color: colors.text },
    streak: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.accentSoft, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99 },
    streakText: { fontWeight: '800', color: colors.accent },
    hero: { backgroundColor: colors.navy, borderRadius: 24, padding: 20, gap: 12, overflow: 'hidden' },
    heroRing: { position: 'absolute', width: 210, height: 210, borderRadius: 105, borderWidth: 34, borderColor: 'rgba(214,49,58,0.28)', right: -70, top: -70 },
    heroTitle: { color: '#fff', fontSize: 28, fontWeight: '900', lineHeight: 34 },
    heroText: { color: colors.navyText, fontSize: 14.5 },
    heroButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.action, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 99 },
    heroButtonText: { color: '#fff', fontWeight: '800', fontSize: 15 },
    heroStats: { flexDirection: 'row', gap: 8, marginTop: 4 },
    heroStat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
    heroValue: { color: '#fff', fontSize: 18, fontWeight: '800' },
    heroLabel: { color: colors.navyText, fontSize: 12 },
    task: { borderColor: colors.errorBorder },
    waiting: { opacity: 0.6 },
  }), [colors]);
}
