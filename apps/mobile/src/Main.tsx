import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MeDto, ReviewDto } from '../../../packages/shared/src';
import { Icon, IconName } from './components';
import { apiPath, Open, TabId, Target } from './navigation';
import { ExamScreen } from './screens/Exam';
import { HomeTab } from './screens/HomeTab';
import { LeadersTab } from './screens/LeadersTab';
import { PracticeTab } from './screens/PracticeTab';
import { ProfileTab } from './screens/ProfileTab';
import { ResultsTab } from './screens/ResultsTab';
import { ReviewScreen } from './screens/Review';
import type { Skill } from './skills';
import { colors } from './theme';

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
  const [tab, setTab] = useState<TabId>('home');
  const [skill, setSkill] = useState<Skill>('okuma');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const close = useCallback(() => setOverlay(null), []);
  const open: Open = (target) => setOverlay({ ...target, review: null });

  // Android "orqaga": boshqa bo'limdan bosh sahifaga qaytadi
  useEffect(() => {
    if (overlay || tab === 'home') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setTab('home');
      return true;
    });
    return () => subscription.remove();
  }, [tab, overlay]);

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
        {tab === 'home' ? <HomeTab me={me} open={open} goTab={setTab} goPractice={goPractice} />
          : tab === 'practice' ? <PracticeTab skill={skill} onSkill={setSkill} open={open} />
          : tab === 'results' ? <ResultsTab open={open} />
          : tab === 'leaders' ? <LeadersTab />
          : <ProfileTab me={me} onLogout={onLogout} />}
      </View>
      <View style={styles.bar} accessibilityRole="tablist">
        {TABS.map((t) => {
          const selected = t.id === tab;
          return (
            <Pressable key={t.id} style={styles.item} onPress={() => setTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected }}>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 7, paddingBottom: 6 },
  item: { flex: 1, alignItems: 'center', gap: 2 },
  iconWrap: { paddingHorizontal: 16, paddingVertical: 3, borderRadius: 99 },
  iconWrapActive: { backgroundColor: colors.accentSoft },
  label: { fontSize: 11, color: colors.faint, fontWeight: '600' },
  labelActive: { color: colors.accent, fontWeight: '800' },
});
