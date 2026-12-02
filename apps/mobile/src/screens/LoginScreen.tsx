import { useColors } from '../theme';
import { useMemo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { TokensDto } from '../../../../packages/shared/src';
import { ApiError, api, canChooseServer, saveTokens } from '../api';
import * as storage from '../storage';
import { TelegramAccess } from './TelegramAccess';
import { LoginSupport } from './LoginSupport';
import { Icon } from '../components';
import { useServerField } from '../ServerField';
import { ActionButton, Field } from '../ui';

const SUPPORT_KEY = 'turkprep.support.token';

export function LoginScreen({ onDone }: { onDone: () => Promise<void> }) {
  const colors = useColors();
  const styles = useScreenStyles();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const server = useServerField();
  const [bot, setBot] = useState<string | null>(null);
  const [telegram, setTelegram] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);

  useEffect(() => {
    void api<{ username: string | null }>('GET', '/auth/telegram/config').then((value) => setBot(value.username)).catch(() => {});
  }, []);
  const [support, setSupport] = useState(false);
  const [loginFailed, setLoginFailed] = useState(false);
  const [unread, setUnread] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    void storage.getItemAsync(SUPPORT_KEY).then(setToken).catch(() => {});
  }, []);

  useEffect(() => {
    if (!token || support) return;
    let active = true;
    const refresh = () => void api<{ unread: boolean }>('POST', '/support/guest/status', { token })
      .then((result) => { if (active) setUnread(result.unread); })
      .catch(() => {});
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [token, support]);
  const visibilityLabel = visible ? 'Parolni yashirish' : "Parolni ko'rsatish";

  async function signIn() {
    if (!login.trim() || !password) throw new Error('Login va parolni kiriting');
    if (canChooseServer) await server.apply();
    await saveTokens(null);
    try {
      await saveTokens(await api<TokensDto>('POST', '/auth/login', { login: login.trim(), password, client: 'mobile' }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setLoginFailed(true);
      throw error;
    }
    await onDone();
  }

  if (telegram && bot) {
    return <TelegramAccess username={bot} onBack={() => setTelegram(false)} onDone={(name) => {
      setLogin(name);
      setPassword('');
      setPasswordSaved(true);
      setTelegram(false);
    }} />;
  }

  if (support) {
    return <LoginSupport login={login} token={token} onToken={async (value) => {
      await storage.setItemAsync(SUPPORT_KEY, value);
      setToken(value);
    }} onRead={() => setUnread(false)} onBack={() => setSupport(false)} />;
  }

  return (
    <View style={styles.layout}>
      {unread && (
        <Pressable style={styles.banner} accessibilityRole="button" onPress={() => setSupport(true)}>
          <Text style={styles.description}>Markaz adminidan yangi xabar</Text>
        </Pressable>
      )}
      <View style={styles.brand}>
        <View style={styles.mark}><Text style={styles.markText}>T</Text></View>
        <Text style={styles.brandText}>TurkPrep</Text>
      </View>
      <View style={styles.card}>
        <View style={styles.intro}>
          <Text style={styles.heading} accessibilityRole="header">Xush kelibsiz</Text>
          <Text style={styles.description}>O'quv markazingiz bergan login va parol bilan kiring.</Text>
        </View>
        <Field label="Login" value={login} onChangeText={setLogin} textContentType="username" autoComplete="username" />
        <View>
          <Field label="Parol" value={password} onChangeText={setPassword} secureTextEntry={!visible} textContentType="password" autoComplete="current-password" style={styles.password} />
          <Pressable style={styles.visibility} accessibilityRole="button" accessibilityLabel={visibilityLabel} onPress={() => setVisible(!visible)}>
            <Icon name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
          </Pressable>
        </View>
        {passwordSaved && <Text style={styles.description}>Parol saqlandi. Yangi parol bilan kiring.</Text>}
        <ActionButton title="Kirish" onPress={signIn} />
        {bot && <ActionButton secondary title="Telegram orqali faollashtirish / parolni tiklash" onPress={async () => setTelegram(true)} />}
        {(loginFailed || token) && <ActionButton
          secondary title={token ? 'Markaz bilan suhbat' : 'Markaz adminiga yozish'}
          onPress={async () => { if (canChooseServer) await server.apply(); setSupport(true); }}
        />}
      </View>
      {canChooseServer && server.field}
    </View>
  );
}

function useScreenStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    banner: { padding: 12, borderRadius: 12, backgroundColor: colors.accentSoft },
    layout: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 24 },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    mark: { width: 48, height: 48, backgroundColor: colors.action, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    markText: { color: '#fff', fontSize: 25, fontWeight: '800' },
    brandText: { color: colors.text, fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
    card: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 24, padding: 22, gap: 18 },
    intro: { gap: 6 },
    heading: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
    description: { color: colors.muted, fontSize: 15, lineHeight: 22 },
    password: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 12, minHeight: 48, paddingVertical: 12, paddingLeft: 12, paddingRight: 50, fontSize: 16, color: colors.text },
    visibility: { position: 'absolute', bottom: 2, right: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  }), [colors]);
}