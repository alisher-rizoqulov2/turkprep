import { useColors } from './theme';
import { useMemo } from 'react';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { serverAddress } from './api';
import { Bar, Icon, useComponentStyles } from './components';
import * as storage from './storage';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/**
 * `maxPlays` berilsa (imtihon), har bir yangi eshitish sanaladi va ilova yopilib ochilsa ham saqlanadi.
 * To'xtatib davom ettirish sanalmaydi. Oldinga-orqaga surish yo'q.
 */
export function AudioPlayer(props: { url: string; maxPlays?: number | null; countKey?: string }) {
  const colors = useColors();
  const styles = useScreenStyles();
  const ui = useComponentStyles();
  const { maxPlays = null, countKey } = props;
  // Imzolangan link har safar boshqacha, shuning uchun birinchisi ushlab turiladi
  const [uri] = useState(() => serverAddress() + props.url);
  const player = useAudioPlayer({ uri });
  const status = useAudioPlayerStatus(player);
  const [used, setUsed] = useState<number | null>(countKey ? null : 0);
  /** Boshlangan va hali oxiriga yetmagan eshitish */
  const inPlay = useRef(false);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  useEffect(() => {
    if (countKey) void storage.getItemAsync(countKey).then((v) => setUsed(Number(v ?? 0)));
  }, [countKey]);

  useEffect(() => {
    if (status.didJustFinish) inPlay.current = false;
  }, [status.didJustFinish]);

  const limited = maxPlays !== null;
  const spent = limited && (used ?? 0) >= maxPlays && !inPlay.current && !status.playing;
  const disabled = !status.isLoaded || used === null || spent;

  async function toggle() {
    if (status.playing) return player.pause();
    if (!inPlay.current) {
      if (limited) {
        if ((used ?? 0) >= maxPlays) return;
        const next = (used ?? 0) + 1;
        setUsed(next);
        if (countKey) await storage.setItemAsync(countKey, String(next));
      }
      inPlay.current = true;
      await player.seekTo(0);
    }
    player.play();
  }

  return (
    <View style={styles.box}>
      <View style={[ui.row, { gap: 12 }]}>
        <Pressable
          style={[styles.button, disabled && styles.disabled]}
          disabled={disabled}
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={status.playing ? "To'xtatish" : 'Audioni eshitish'}
        >
          <Icon name={status.playing ? 'pause' : 'play'} size={22} color="#fff" />
        </Pressable>
        <View style={[ui.flex, { gap: 6 }]}>
          <Bar percent={status.duration > 0 ? (status.currentTime / status.duration) * 100 : 0} color={colors.violet} />
          <Text style={ui.muted}>
            {status.isLoaded ? `${clock(status.currentTime)} / ${clock(status.duration || 0)}` : 'Audio yuklanmoqda…'}
          </Text>
        </View>
      </View>
      {limited ? (
        <Text style={ui.muted}>
          {spent ? 'Eshitish imkoni tugadi' : `Yana ${Math.max(0, maxPlays - (used ?? 0))} marta boshidan eshitish mumkin`}
        </Text>
      ) : null}
    </View>
  );
}

function useScreenStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    box: { gap: 8 },
    button: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center' },
    disabled: { opacity: 0.4 },
  }), [colors]);
}
