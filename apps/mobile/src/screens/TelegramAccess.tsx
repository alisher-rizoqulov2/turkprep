import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { api } from '../api';
import { ActionButton, Field, useUiStyles } from '../ui';

export function TelegramAccess({ username, onBack, onDone }: {
  username: string;
  onBack: () => void;
  onDone: (login: string) => void;
}) {
  const styles = useUiStyles();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Telegram orqali hisobni ochish</Text>
      <Text style={styles.passage}>Botda Start bosing va o‘z raqamingizni ulashing. Bot yuborgan kodni shu yerga kiriting.</Text>
      <ActionButton secondary title="Telegram botni ochish" onPress={async () => Linking.openURL(`https://t.me/${username}?start=turkprep`)} />
      <Field label="Bot yuborgan kod" value={code} onChangeText={setCode} maxLength={48} autoComplete="one-time-code" />
      <Field label="Yangi parol" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <Field label="Parolni takrorlang" value={repeat} onChangeText={setRepeat} secureTextEntry />
      <ActionButton title="Parolni saqlash" onPress={async () => {
        const normalized = code.replace(/\s/g, '');
        if (!/^[a-fA-F0-9]{32}$/.test(normalized)) throw new Error('Telegram bot yuborgan kodni to‘liq kiriting');
        if (password.length < 8) throw new Error('Parol kamida 8 belgidan iborat bo‘lsin');
        if (password !== repeat) throw new Error('Parollar bir xil emas');
        const result = await api<{ login: string }>('POST', '/auth/telegram/redeem', { code: normalized, password });
        onDone(result.login);
      }} />
      <ActionButton secondary title="Kirishga qaytish" onPress={async () => onBack()} />
    </View>
  );
}
