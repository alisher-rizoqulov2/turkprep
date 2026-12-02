import { useColors } from './theme';
import { useMemo, useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MeDto, NoticeDto, ReviewDto } from '../../../packages/shared/src';
import { api } from './api';
import { ActionButton, useUiStyles } from './ui';
import { Icon, IconName, Page, Title } from './components';
import { apiPath, Open, TabId, Target } from './navigation';
import { ExamScreen } from './screens/Exam';
import { HomeTab } from './screens/HomeTab';
import { LeadersTab } from './screens/LeadersTab';
import { PracticeTab } from './screens/PracticeTab';
import { ProfileTab } from './screens/ProfileTab';
import { ResultsTab } from './screens/ResultsTab';
import { ReviewScreen } from './screens/Review';
import type { Skill } from './skills';

const TABS: { id: TabId; label: string; icon: IconName; active: IconName }[] = [
  { id: 'home', label: 'Bosh sahifa', icon: 'home-outline', active: 'home' },
  { id: 'practice', label: 'Mashqlar', icon: 'barbell-outline', active: 'barbell' },
  { id: 'results', label: 'Natijalar', icon: 'stats-chart-outline', active: 'stats-chart' },
  { id: 'leaders', label: 'Reyting', icon: 'trophy-outline', active: 'trophy' },
  { id: 'profile', label: 'Profil', icon: 'person-outline', active: 'person' },
];

type Overlay = (Target & { review: ReviewDto | null }) | null;

/** Kirgan o'quvchining ilovasi: pastki menyu va uning ustida ochiladigan test ekranlari */
export function Main({ me, onLogout }: { me: MeDto; onLogout: () => Promise<void> }) {
  const colors = useColors();
  const styles = useScreenStyles();
  const ui = useUiStyles();
  const [notices, setNotices] = useState<NoticeDto[]>([]);
  const [inbox, setInbox] = useState(false);
  const [noticeError, setNoticeError] = useState('');
  const unread = notices.filter((item) => !item.read).length;
  const refreshNotices = useCallback(async () => {
    try {
      setNotices(await api<NoticeDto[]>('GET', '/notices/mine'));
      setNoticeError('');
    } catch (error) {
      setNoticeError((error as Error).message);
    }
  }, []);
  useEffect(() => {
    void refreshNotices();
    const timer = setInterval(() => void refreshNotices(), 30000);
    return () => clearInterval(timer);
  }, [refreshNotices]);
  const [tab, setTab] = useState<TabId>('home');
  const [skill, setSkill] = useState<Skill>('okuma');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const close = useCallback(() => setOverlay(null), []);
  const open: Open = (target) => setOverlay({ ...target, review: null });

  // Android "orqaga": boshqa bo'limdan bosh sahifaga qaytadi
  useEffect(() => {
    if (overlay || (!inbox && tab === 'home')) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (inbox) setInbox(false);
      else setTab('home');
      return true;
    });
    return () => subscription.remove();
  }, [tab, overlay, inbox]);

  if (overlay && !overlay.done) {
    return (
      <ExamScreen
        key={apiPath(overlay)}
        path={apiPath(overlay)}
        onLeave={close}
        onDone={(review) => setOverlay({ ...overlay, done: true, review })}
      />
    );
  }
  if (overlay) return <ReviewScreen path={apiPath(overlay)} initial={overlay.review} onBack={close} />;

  const goPractice = (next: Skill) => {
    setSkill(next);
    setTab('practice');
  };

  return (
    <View style={styles.flex}>
      <View style={styles.flex}>
        <Pressable style={styles.noticeButton} accessibilityRole="button" onPress={() => {
          setInbox(!inbox);
          if (!inbox) void refreshNotices();
        }}>
          <Icon name="notifications-outline" size={20} color={colors.accent} />
          <Text style={ui.cardAction}>{inbox ? 'Xabarlarni yopish' : unread ? `Xabarlar · ${unread} ta yangi` : 'Xabarlar'}</Text>
        </Pressable>
        {inbox ? (
          <Page onRefresh={refreshNotices}>
            <Title>Xabarlar</Title>
            {noticeError && <Text style={ui.error}>{noticeError}</Text>}
            {!noticeError && notices.length === 0 && <Text style={ui.cardMeta}>Hozircha xabar yo‘q</Text>}
            {notices.map((notice) => (
              <View style={ui.card} key={notice.key}>
                <Text style={ui.cardTitle}>{notice.title}</Text>
                <Text style={ui.passage}>{notice.text}</Text>
                <Text style={ui.cardMeta}>{new Date(notice.date).toLocaleString('uz-UZ')}</Text>
                {!notice.read && <ActionButton secondary title="O‘qildi" onPress={async () => {
                  await api('POST', '/notices/mine/read', { key: notice.key });
                  await refreshNotices();
                }} />}
              </View>
            ))}
          </Page>
        ) : tab === 'home' ? <HomeTab me={me} open={open} goTab={setTab} goPractice={goPractice} />
          : tab === 'practice' ? <PracticeTab skill={skill} onSkill={setSkill} open={open} />
          : tab === 'results' ? <ResultsTab open={open} />
          : tab === 'leaders' ? <LeadersTab />
          : <ProfileTab me={me} onLogout={onLogout} />}
      </View>
      <View style={styles.bar} accessibilityRole="tablist">
        {TABS.map((t) => {
          const selected = t.id === tab;
          return (
            <Pressable key={t.id} style={styles.item} onPress={() => { setInbox(false); setTab(t.id); }} accessibilityRole="tab" accessibilityState={{ selected }}>
              <View style={[styles.iconWrap, selected && styles.iconWrapActive]}>
                <Icon name={selected ? t.active : t.icon} size={21} color={selected ? colors.accent : colors.faint} />
              </View>
              <Text style={[styles.label, selected && styles.labelActive]} numberOfLines={1}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function useScreenStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    flex: { flex: 1 },
    noticeButton: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6, paddingHorizontal: 18, minHeight: 44 },
    bar: { flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 7, paddingBottom: 6 },
    item: { flex: 1, alignItems: 'center', gap: 2 },
    iconWrap: { paddingHorizontal: 16, paddingVertical: 3, borderRadius: 99 },
    iconWrapActive: { backgroundColor: colors.accentSoft },
    label: { fontSize: 11, color: colors.faint, fontWeight: '600' },
    labelActive: { color: colors.accent, fontWeight: '800' },
  }), [colors]);
}
