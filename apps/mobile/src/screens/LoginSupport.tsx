import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import { ActionButton, Field, useUiStyles } from '../ui';

type Message = { id: string; fromAdmin: boolean; text: string };

export function LoginSupport({ login, token, onToken, onRead, onBack }: {
  login: string;
  token: string | null;
  onToken: (token: string) => Promise<void>;
  onRead: () => void;
  onBack: () => void;
}) {
  const styles = useUiStyles();
  const [centerCode, setCenterCode] = useState(login.includes('.') ? login.split('.')[0] : '');
  const [username, setUsername] = useState(login);
  const [text, setText] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState('');

  async function read(activeToken: string) {
    const response = await api<{ messages: Message[] }>('POST', '/support/guest/read', { token: activeToken });
    setMessages(response.messages);
    setError('');
    onRead();
  }

  useEffect(() => {
    if (!token) return;
    const update = () => void read(token).catch((e: Error) => setError(e.message));
    update();
    const timer = setInterval(update, 15000);
    return () => clearInterval(timer);
  }, [token]);

  async function send() {
    if (!text.trim()) throw new Error('Xabar yozing');
    if (token) {
      await api('POST', '/support/guest/message', { token, text: text.trim() });
      setText('');
      await read(token);
    } else {
      if (!centerCode.trim() || !username.trim()) throw new Error('Markaz kodi va loginni kiriting');
      const response = await api<{ token: string }>('POST', '/support/guest', {
        centerCode: centerCode.trim(), login: username.trim(), text: text.trim(),
      });
      await onToken(response.token);
      setText('');
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Markaz adminiga yozish</Text>
      {!token && <>
        <Field label="Markaz kodi" value={centerCode} onChangeText={setCenterCode} maxLength={20} />
        <Field label="Login" value={username} onChangeText={setUsername} maxLength={80} />
      </>}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {messages.map((message) => (
        <View key={message.id} style={styles.option}>
          <Text style={styles.cardMeta}>{message.fromAdmin ? 'Markaz admini' : 'Siz'}</Text>
          <Text style={styles.passage}>{message.text}</Text>
        </View>
      ))}
      <Text style={styles.cardMeta}>Parolingizni xabarga yozmang.</Text>
      <Field label="Xabar" value={text} onChangeText={setText} multiline maxLength={1000} />
      <ActionButton title="Xabar yuborish" onPress={send} />
      <ActionButton title="Kirish oynasiga qaytish" secondary onPress={async () => onBack()} />
    </View>
  );
}
