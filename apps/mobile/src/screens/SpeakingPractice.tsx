import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useComponentStyles } from '../components';
import { ActionButton, useUiStyles } from '../ui';

const conversation = [
  'Yaşadığınız yerde işe veya okula giderken hangi ulaşım araçlarını tercih ediyorsunuz?',
  'Toplu taşımanın günlük hayatınızı kolaylaştırdığı bir örnek verebilir misiniz?',
  'Sizce insanlar kısa mesafelerde bile neden özel araç kullanıyor?',
  'Şehrinizde bisiklet kullanımını artırmak için neler yapılabilir?',
  'Merkezde araç kullanımına sınır getirilse kimler bundan etkilenir?',
  'Bir belediyenin bütçesi sınırlıysa ulaşımda hangi soruna öncelik vermeli? Neden?',
  'Önerdiğiniz çözümün işe yarayıp yaramadığını nasıl anlarsınız?',
];

const stages = [
  { title: 'Suhbat', seconds: 600, instruction: "O'qituvchi savollarni navbat bilan beradi va javobga qarab qo'shimcha savol so'rashi mumkin." },
  { title: 'Tayyorgarlik', seconds: 60, instruction: "Mavzu bo'yicha asosiy fikrlaringizni tartiblang." },
  { title: 'Mustaqil nutq', seconds: 300, instruction: "Fikringizni asoslang, misol keltiring va yakunda xulosa qiling." },
];

export function SpeakingPractice() {
  const styles = useUiStyles();
  const ui = useComponentStyles();
  const [step, setStep] = useState<number | null>(null);
  const [question, setQuestion] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const stage = step === null ? undefined : stages[step];

  useEffect(() => {
    if (!deadline) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [deadline]);

  function start(index: number) {
    const seconds = stages[index]?.seconds ?? 0;
    setStep(index);
    setQuestion(0);
    setRemaining(seconds);
    setDeadline(seconds ? Date.now() + seconds * 1000 : 0);
  }

  if (step === null || !stage) {
    return (
      <View style={ui.card}>
        <Text style={ui.cardTitle}>{step === null ? 'Konuşma · TYS mashqi' : 'Mashq yakunlandi'}</Text>
        <Text style={ui.muted}>7 savolli suhbat · 10 daqiqa</Text>
        <Text style={ui.muted}>Tayyorgarlik · 1 daqiqa</Text>
        <Text style={ui.muted}>Mustaqil nutq · 5 daqiqa</Text>
        <ActionButton title={step === null ? 'Mashqni boshlash' : 'Qayta boshlash'} onPress={async () => start(0)} />
      </View>
    );
  }

  const minutes = Math.floor(remaining / 60);
  const seconds = String(remaining % 60).padStart(2, '0');

  return (
    <View style={ui.card}>
      <Text style={ui.cardTitle}>{stage.title} · {minutes}:{seconds}</Text>
      <Text style={ui.muted}>{step === 0 ? "Savolni o'qing va unga ovoz chiqarib javob bering." : stage.instruction}</Text>
      {remaining === 0 && <Text accessibilityRole="alert" style={ui.muted}>Bu bosqich vaqti tugadi.</Text>}
      <Text style={ui.cardTitle}>{step === 0 ? `Savol ${question + 1} / ${conversation.length}` : 'Mustaqil nutq mavzusi'}</Text>
      <Text style={styles.passage}>{step === 0 ? conversation[question] : 'Bir mahallede kullanılmayan bir bina gençler için yeniden değerlendirilecek. Kütüphane, spor merkezi veya atölye seçeneklerinden birini önerin. Tercihinizi, olası zorlukları ve bu zorluklara çözüm önerilerinizi açıklayın.'}</Text>
      {step === 0 && remaining > 0 && question < conversation.length - 1 && (
        <ActionButton secondary title="Keyingi savol" onPress={async () => setQuestion(question + 1)} />
      )}
      <ActionButton title={step === 2 ? 'Mashqni yakunlash' : 'Keyingi bosqich'} onPress={async () => start(step + 1)} />
    </View>
  );
}