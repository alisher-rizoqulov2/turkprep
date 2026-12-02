import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { ExamDto, ReviewDto } from '../../../../packages/shared/src';
import { api } from '../api';
import { SpeakingAnswer } from './SpeakingAnswer';
import { AudioPlayer } from '../AudioPlayer';
import * as storage from '../storage';
import { ActionButton, useUiStyles } from '../ui';

type Answers = (number | null)[];

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

export function ExamScreen(props: { path: string; onDone: (review: ReviewDto) => void; onLeave: () => void }) {
  const styles = useUiStyles();
  const { path, onDone, onLeave } = props;
  const [exam, setExam] = useState<ExamDto | null>(null);
  const [answers, setAnswers] = useState<Answers>([]);
  const [left, setLeft] = useState(0);
  const [error, setError] = useState('');
  /** Yozma topshiriq matni; qoralama serverda saqlanadi */
  const [essay, setEssay] = useState('');
  const [draftState, setDraftState] = useState<'saved' | 'pending' | 'failed'>('saved');
  const essayRef = useRef('');
  const savedRef = useRef('');
  const isWriting = useRef(false);
  const deadline = useRef(0);
  const answersRef = useRef<Answers>([]);
  const sending = useRef(false);
  const autoSent = useRef(false);
  // Ilova yopilib qolsa ham belgilangan javoblar yo'qolmaydi
  // SecureStore kalitida faqat harf, raqam, nuqta, chiziqcha va pastki chiziq bo'lishi mumkin
  const draftKey = `draft${path.replace(/\//g, '.')}`;

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await api<ExamDto>('POST', `${path}/start`);
      const count = data.passages.reduce((n, p) => n + p.questions.length, 0);
      const saved: Answers | null = JSON.parse((await storage.getItemAsync(draftKey)) ?? 'null');
      const initial = saved?.length === count ? saved : Array<number | null>(count).fill(null);
      answersRef.current = initial;
      setAnswers(initial);
      isWriting.current = !!data.writing;
      essayRef.current = savedRef.current = data.writing?.draft ?? '';
      setEssay(essayRef.current);
      deadline.current = Date.now() + data.secondsLeft * 1000;
      setLeft(data.secondsLeft);
      setExam(data);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [path, draftKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      const review = isWriting.current
        ? await api<ReviewDto>('POST', `${path}/essay`, { text: essayRef.current })
        : await api<ReviewDto>('POST', `${path}/submit`, { answers: answersRef.current });
      await storage.deleteItemAsync(draftKey);
      onDone(review);
    } finally {
      sending.current = false;
    }
  }, [path, draftKey, onDone]);

  const saveDraft = useCallback(async () => {
    const text = essayRef.current;
    if (!isWriting.current || sending.current || text === savedRef.current) return;
    try {
      await api('PUT', `${path}/draft`, { text });
      savedRef.current = text;
      setDraftState(essayRef.current === text ? 'saved' : 'pending');
    } catch {
      setDraftState('failed');
    }
  }, [path]);

  // Yozish davomida har 5 soniyada saqlanadi (har harfda emas)
  useEffect(() => {
    if (!exam?.writing) return;
    const timer = setInterval(() => void saveDraft(), 5000);
    return () => clearInterval(timer);
  }, [exam, saveDraft]);

  useEffect(() => {
    if (!exam || exam.speaking) return;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.round((deadline.current - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0 && !autoSent.current) {
        autoSent.current = true;
        submit().catch((e: Error) => setError(`${e.message}. "Topshirish" tugmasini bosing`));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [exam, submit]);

  const leave = useCallback(() => {
    Alert.alert('Testdan chiqasizmi?', "Vaqt to'xtamaydi. Javoblaringiz saqlanib qoladi.", [
      { text: 'Qolish', style: 'cancel' },
      { text: 'Chiqish', onPress: () => void saveDraft().finally(onLeave) },
    ]);
  }, [onLeave, saveDraft]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  }, [leave]);

  const choose = (index: number, option: number) => {
    const next = answersRef.current.map((value, i) => (i === index ? option : value));
    answersRef.current = next;
    setAnswers(next);
    void storage.setItemAsync(draftKey, JSON.stringify(next));
  };

  /** Har bir matndagi birinchi savolning umumiy tartib raqami */
  const offsets = useMemo(() => {
    let total = 0;
    return exam?.passages.map((p) => {
      const start = total;
      total += p.questions.length;
      return start;
    }) ?? [];
  }, [exam]);

  if (!exam) {
    return (
      <View style={styles.screen}>
        {error ? (
          <>
            <Text style={styles.error}>{error}</Text>
            <ActionButton title="Qayta urinish" onPress={load} />
            <ActionButton title="Orqaga" secondary onPress={async () => onLeave()} />
          </>
        ) : <ActivityIndicator size="large" />}
      </View>
    );
  }

  if (exam.speaking) {
    return <SpeakingAnswer path={path} title={exam.title} prompt={exam.speaking.prompt} deadline={deadline.current} onDone={onDone} onLeave={leave} />;
  }

  const answered = answers.filter((a) => a !== null).length;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  const finish = () =>
    new Promise<void>((resolve, reject) => {
      const missing = answers.length - answered;
      const words = wordCount(essayRef.current);
      const warning = exam.writing
        ? words < exam.writing.minWords
          ? `${words} ta so'z yozdingiz, kamida ${exam.writing.minWords} ta kerak.`
          : "Keyin o'zgartirib bo'lmaydi."
        : missing ? `${missing} ta savolga javob bermadingiz.` : "Keyin o'zgartirib bo'lmaydi.";
      Alert.alert('Topshirilsinmi?', warning, [
        { text: 'Bekor qilish', style: 'cancel', onPress: () => resolve() },
        { text: 'Topshirish', onPress: () => submit().then(resolve, reject) },
      ], { cancelable: false });
    });

  return (
    <View style={styles.flex}>
      <View style={styles.examBar}>
        <Pressable onPress={leave} accessibilityRole="button"><Text style={styles.barLink}>← Chiqish</Text></Pressable>
        <Text style={styles.barText}>{exam.writing ? `${wordCount(essay)}/${exam.writing.minWords} so'z` : `${answered}/${answers.length}`}</Text>
        <Text style={[styles.barClock, left < 60 && styles.barUrgent]}>{clock}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        <Text style={styles.cardTitle}>{exam.title}</Text>
        {exam.writing ? (
          <View style={styles.gap}>
            <View style={styles.card}>
              <Text style={styles.passage}>{exam.writing.prompt}</Text>
              <Text style={styles.cardMeta}>Kamida {exam.writing.minWords} ta so'z, turkcha.</Text>
            </View>
            <TextInput
              style={styles.essay}
              multiline
              value={essay}
              maxLength={10000}
              placeholder="Matningizni shu yerga yozing…"
              placeholderTextColor="#9aa0b4"
              accessibilityLabel="Yozma ish matni"
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              onChangeText={(text) => {
                essayRef.current = text;
                setEssay(text);
                setDraftState('pending');
              }}
              onBlur={() => void saveDraft()}
            />
            <Text style={[styles.cardMeta, draftState === 'failed' && styles.wrong]}>
              {draftState === 'saved' ? 'Qoralama saqlangan'
                : draftState === 'pending' ? 'Saqlanmoqda…'
                  : "Qoralama saqlanmadi. Internetni tekshiring, ilovani yopmang"}
            </Text>
          </View>
        ) : null}
        {exam.passages.map((passage, p) => (
          <View key={p} style={styles.gap}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{passage.title}</Text>
              {passage.audioUrl ? (
                <AudioPlayer url={passage.audioUrl} maxPlays={exam.maxPlays} countKey={exam.maxPlays ? `${draftKey}.plays${p}` : undefined} />
              ) : <Text style={styles.passage} selectable>{passage.text}</Text>}
            </View>
            {passage.questions.map((question, q) => {
              const index = offsets[p] + q;
              return (
                <View key={q} style={styles.card}>
                  <Text style={styles.prompt}>{index + 1}. {question.prompt}</Text>
                  {question.options.map((option, o) => {
                    const picked = answers[index] === o;
                    return (
                      <Pressable
                        key={o}
                        style={[styles.option, picked && styles.optionPicked]}
                        onPress={() => choose(index, o)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: picked }}
                      >
                        <Text style={[styles.optionText, picked && styles.optionTextPicked]}>{String.fromCharCode(65 + o)}) {option}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        ))}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <ActionButton title="Topshirish" onPress={finish} />
      </ScrollView>
    </View>
  );
}
