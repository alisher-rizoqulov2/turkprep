import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, ScrollView, Text, View } from 'react-native';
import type { ReviewDto } from '../../../../packages/shared/src';
import { api } from '../api';
import { AudioPlayer } from '../AudioPlayer';
import { ActionButton, useUiStyles } from '../ui';

export function ReviewScreen(props: { path: string; initial: ReviewDto | null; onBack: () => void }) {
  const styles = useUiStyles();
  const { path, onBack } = props;
  const [review, setReview] = useState(props.initial);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setReview(await api<ReviewDto>('GET', `${path}/result`));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [path]);

  useEffect(() => {
    if (!props.initial) void load();
  }, [load, props.initial]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);

  if (!review) {
    return (
      <View style={styles.screen}>
        {error ? <><Text style={styles.error}>{error}</Text><ActionButton title="Qayta urinish" onPress={load} /></> : <ActivityIndicator size="large" />}
        <ActionButton title="Orqaga" secondary onPress={async () => onBack()} />
      </View>
    );
  }

  const manual = review.writing ?? review.speaking;
  return (
    <ScrollView contentContainerStyle={styles.list}>
      <View style={styles.scoreBox}>
        <Text style={styles.score}>{manual && !manual.graded ? '✓' : `${review.score}/${review.total}`}</Text>
        <Text style={styles.scoreSub}>
          {manual
            ? manual.graded ? "O'qituvchi bahosi" : 'Topshirildi. Baho hali yo\'q'
            : `${Math.round((review.score / review.total) * 100)}% to'g'ri`}
          {review.isLate ? ' · kech topshirildi' : ''}
        </Text>
      </View>
      {review.speaking?.feedback && <View style={styles.card}><Text style={styles.cardTitle}>O'qituvchi izohi</Text><Text style={styles.passage}>{review.speaking.feedback}</Text></View>}
      {review.writing ? (
        <>
          {review.writing.feedback ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>O'qituvchi izohi</Text>
              <Text style={styles.passage}>{review.writing.feedback}</Text>
            </View>
          ) : null}
          <View style={styles.card}>
            <Text style={styles.cardMeta}>{review.writing.prompt}</Text>
            <Text style={styles.passage} selectable>{review.writing.text || 'Matn yozilmagan'}</Text>
          </View>
          {review.hiddenUntil ? (
            <Text style={styles.text}>Baho imtihon yopilgach ({new Date(review.hiddenUntil).toLocaleString('ru-RU')}) ko'rinadi.</Text>
          ) : null}
        </>
      ) : null}
      {review.hiddenUntil && !review.writing ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Imtihon qabul qilindi ✓</Text>
          <Text style={styles.text}>
            To'g'ri javoblar va izohlar imtihon yopilgach ({new Date(review.hiddenUntil).toLocaleString('ru-RU')}) ochiladi.
            O'shanda "Natijalarim"dan shu testni qayta oching.
          </Text>
        </View>
      ) : null}
      {review.listening?.map((part, i) => (
        <View key={`audio${i}`} style={styles.card}>
          <Text style={styles.cardTitle}>{part.title}</Text>
          <AudioPlayer url={part.audioUrl} />
          {part.transcript ? <Text style={styles.passage} selectable>{part.transcript}</Text> : null}
        </View>
      ))}
      {review.questions.map((q, i) => {
        const ok = q.chosen === q.answer;
        return (
          <View key={i} style={styles.card}>
            <Text style={[styles.cardMeta, ok ? styles.cardDone : styles.wrong]}>{ok ? "✓ To'g'ri" : q.chosen === null ? '— Javob berilmagan' : "✗ Noto'g'ri"}</Text>
            <Text style={styles.prompt}>{i + 1}. {q.prompt}</Text>
            {q.options.map((option, o) => (
              <View key={o} style={[styles.option, o === q.answer && styles.optionRight, o === q.chosen && !ok && styles.optionWrong]}>
                <Text style={styles.optionText}>{String.fromCharCode(65 + o)}) {option}</Text>
              </View>
            ))}
            {q.explanation ? <Text style={styles.text}>Izoh: {q.explanation}</Text> : null}
          </View>
        );
      })}
      <ActionButton title="Orqaga qaytish" onPress={async () => onBack()} />
    </ScrollView>
  );
}
