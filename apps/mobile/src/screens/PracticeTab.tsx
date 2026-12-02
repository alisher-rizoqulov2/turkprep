import { useColors } from '../theme';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { PracticeItemDto, PracticeStatus } from '../../../../packages/shared/src';
import { Badge, Chips, Empty, Icon, IconBubble, Loading, Page, Title, useComponentStyles, useLoad } from '../components';
import type { Open } from '../navigation';
import { Skill, SKILLS } from '../skills';
import { SpeakingPractice } from './SpeakingPractice';

type Filter = 'all' | 'new' | 'started' | 'done';

const STATUS: Record<PracticeStatus, { label: string; tone: 'plain' | 'green' | 'amber' | 'red' }> = {
  new: { label: 'Yangi', tone: 'plain' },
  started: { label: 'Davom etmoqda', tone: 'amber' },
  done: { label: 'Bajarilgan', tone: 'green' },
  locked: { label: 'Vazifa', tone: 'red' },
};

function TestCard({ item, open }: { item: PracticeItemDto; open: Open }) {
  const colors = useColors();
  const styles = useScreenStyles();
  const ui = useComponentStyles();
  const locked = item.status === 'locked';
  const status = STATUS[item.status];
  const look = SKILLS.find((s) => s.id === item.skill)!;
  const start = () => open({ kind: 'practice', id: item.testId, done: false });
  return (
    <View style={ui.card}>
      <View style={ui.row}>
        <IconBubble name={locked ? 'lock-closed-outline' : look.icon} tint={locked ? colors.muted : look.tint} background={locked ? colors.subtle : look.soft} />
        <View style={[ui.flex, { gap: 3 }]}>
          <Text style={ui.cardTitle}>{item.title}</Text>
          <Text style={ui.muted}>{item.level} · {item.questionCount} savol · {item.durationMin} daqiqa</Text>
        </View>
      </View>
      <View style={styles.footer}>
        <View style={[ui.row, { gap: 8 }]}>
          <Badge label={status.label} tone={status.tone} />
          {item.bestPercent !== null ? <Text style={ui.muted}>Eng yaxshi: {item.bestPercent}%</Text> : null}
        </View>
      </View>
      {locked ? (
        <Text style={ui.muted}>Bu test sizga vazifa qilib berilgan. Bosh sahifadagi "Vazifalarim"dan ishlang.</Text>
      ) : (
        <View style={[ui.row, { gap: 8 }]}>
          {item.attempts > 0 ? (
            <Pressable style={[styles.button, styles.ghost]} onPress={() => open({ kind: 'practice', id: item.testId, done: true })} accessibilityRole="button">
              <Text style={styles.ghostText}>Tahlil</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.button} onPress={start} accessibilityRole="button">
            <Text style={styles.buttonText}>{item.status === 'started' ? 'Davom ettirish' : item.attempts ? 'Qayta ishlash' : 'Boshlash'}</Text>
            <Icon name="arrow-forward" size={16} color="#fff" />
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function PracticeTab(props: { skill: Skill; onSkill: (skill: Skill) => void; open: Open }) {
  const colors = useColors();
  const styles = useScreenStyles();
  const { data, error, reload } = useLoad<PracticeItemDto[]>('/my/practice');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [level, setLevel] = useState('all');
  const skill = SKILLS.find((s) => s.id === props.skill)!;
  const ofSkill = (data ?? []).filter((t) => t.skill === props.skill);
  const levels = [...new Set(ofSkill.map((t) => t.level))].sort();
  const shown = ofSkill
    .filter(
      (t) => (filter === 'all' || t.status === filter)
        && (level === 'all' || t.level === level)
        && t.title.toLowerCase().includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => a.level.localeCompare(b.level) || a.title.localeCompare(b.title));

  return (
    <Page onRefresh={reload}>
      <Title sub="Ko'nikmani tanlang va mashq qiling">Mashqlar</Title>
      <Chips
        value={props.skill}
        onChange={(next) => { setLevel('all'); props.onSkill(next); }}
        options={SKILLS.map((s) => ({ value: s.id, label: s.label, icon: s.icon, count: s.id === 'okuma' || s.id === 'dinleme' ? data?.filter((t) => t.skill === s.id).length : undefined }))}
      />
      {skill.id === 'konusma' ? (
        <SpeakingPractice />
      ) : skill.id === 'yazma' ? (
        <Empty icon={skill.icon} title="Yozma ishlar vazifada" text={"Yozma ishni o'qituvchi tekshiradi. U sizga berilganda Bosh sahifadagi \"Vazifalarim\"da chiqadi."} />
      ) : !skill.ready ? (
        <Empty icon={skill.icon} title={`${skill.label}: tez kunda`} text={`${skill.hint} bo'limi ustida ishlayapmiz. Hozircha Okuma, Dinleme va Yazma tayyor.`} />
      ) : (
        <>
          <View style={styles.search}>
            <Icon name="search" size={18} color={colors.faint} />
            <TextInput style={styles.searchInput} placeholder="Test qidirish…" placeholderTextColor={colors.faint} value={search} onChangeText={setSearch} autoCorrect={false} accessibilityLabel="Test qidirish" />
          </View>
          <Chips
            value={level}
            onChange={setLevel}
            options={[
              { value: 'all', label: 'Barcha daraja' },
              ...levels.map((l) => ({ value: l, label: l, count: ofSkill.filter((t) => t.level === l).length })),
            ]}
          />
          <Chips<Filter>
            value={filter}
            onChange={setFilter}
            options={[{ value: 'all', label: 'Hammasi' }, { value: 'new', label: 'Yangi' }, { value: 'started', label: 'Davom etmoqda' }, { value: 'done', label: 'Bajarilgan' }]}
          />
          {!data ? <Loading error={error} onRetry={reload} /> : shown.length === 0 ? (
            <Empty icon="search-outline" title={ofSkill.length ? 'Hech narsa topilmadi' : "Hozircha test yo'q"} />
          ) : shown.map((item) => <TestCard key={item.testId} item={item} open={props.open} />)}
        </>
      )}
    </Page>
  );
}

function useScreenStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14 },
    searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: colors.text },
    footer: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
    button: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.action, borderRadius: 12, paddingVertical: 12 },
    buttonText: { color: '#fff', fontWeight: '800' },
    ghost: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
    ghostText: { color: colors.text, fontWeight: '700' },
  }), [colors]);
}
