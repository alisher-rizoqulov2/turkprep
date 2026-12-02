import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import type { ReviewDto } from '../../../../packages/shared/src';
import { api } from '../api';
import { AudioPlayer } from '../AudioPlayer';
import { ActionButton, useUiStyles } from '../ui';

export function SpeakingAnswer({ path, title, prompt, deadline, onDone, onLeave }: {
  path: string;
  title: string;
  prompt: string;
  deadline: number;
  onDone: (result: ReviewDto) => void;
  onLeave: () => void;
}) {
  const styles = useUiStyles();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 48000 });
  const status = useAudioRecorderState(recorder);
  const [uri, setUri] = useState<string | null>(null);
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
  const stopping = useRef<Promise<void> | null>(null);

  async function start() {
    if (Date.now() >= deadline) throw new Error('Vaqt tugadi');
    if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) throw new Error('Mikrofonga ruxsat bering');
    const available = Math.min(300, Math.floor((deadline - Date.now()) / 1000));
    if (available < 1) throw new Error('Vaqt tugadi');
    await setAudioModeAsync({ allowsRecording: true });
    await recorder.prepareToRecordAsync();
    recorder.record({ forDuration: available });
    setUri(null);
  }

  async function stop() {
    if (stopping.current) return stopping.current;
    stopping.current = (async () => {
      await recorder.stop();
      setUri(recorder.uri);
      await setAudioModeAsync({ allowsRecording: false });
    })();
    try {
      await stopping.current;
    } finally {
      stopping.current = null;
    }
  }

  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 300);
    return () => clearInterval(timer);
  }, [deadline]);

  useEffect(() => {
    if (!status.isRecording && status.url) setUri(status.url);
  }, [status.isRecording, status.url]);

  useEffect(() => () => { void setAudioModeAsync({ allowsRecording: false }); }, []);

  async function submit() {
    if (!uri) throw new Error('Avval ovoz yozing');
    const form = new FormData();
    form.append('audio', { uri, name: 'javob.m4a', type: 'audio/mp4' } as unknown as Blob);
    onDone(await api<ReviewDto>('POST', `${path}/speaking`, form));
  }

  return (
    <View style={styles.flex}>
      <View style={styles.examBar}>
        <Pressable onPress={onLeave} accessibilityRole="button"><Text style={styles.barLink}>← Chiqish</Text></Pressable>
        <Text style={styles.barClock}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.passage}>{prompt}</Text>
        {Platform.OS === 'web' ? <Text style={styles.cardMeta}>Ovozli javobni telefon ilovasidan yuboring.</Text> : (
          <>
            <Text style={styles.cardMeta}>Ovoz yozuvi 5 daqiqagacha davom etishi mumkin.</Text>
            {status.isRecording ? <ActionButton title="Yozishni tugatish" onPress={stop} /> : (
              <>
                {uri && <AudioPlayer url={uri} />}
                {left > 0 && <ActionButton title={uri ? 'Qayta yozish' : 'Ovoz yozish'} onPress={start} />}
                {uri && <ActionButton title="Ovozli javobni topshirish" onPress={submit} />}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
