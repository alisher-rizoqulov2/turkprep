import type { IconName } from './components';
import { colors } from './theme';

export type Skill = 'konusma' | 'dinleme' | 'okuma' | 'yazma' | 'sinov';

export const SKILLS: { id: Skill; label: string; hint: string; icon: IconName; tint: string; soft: string; ready: boolean }[] = [
  { id: 'konusma', label: 'Konuşma', hint: 'Gapirish', icon: 'mic-outline', tint: colors.accent, soft: colors.accentSoft, ready: false },
  { id: 'dinleme', label: 'Dinleme', hint: 'Tinglash', icon: 'headset-outline', tint: colors.violet, soft: colors.violetSoft, ready: false },
  { id: 'okuma', label: 'Okuma', hint: "O'qish", icon: 'book-outline', tint: colors.blue, soft: colors.blueSoft, ready: true },
  { id: 'yazma', label: 'Yazma', hint: 'Yozish', icon: 'create-outline', tint: colors.amber, soft: colors.amberSoft, ready: false },
  { id: 'sinov', label: 'Sinov', hint: "To'liq imtihon", icon: 'ribbon-outline', tint: colors.green, soft: colors.greenSoft, ready: false },
];
