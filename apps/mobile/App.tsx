import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { MeDto, TokensDto } from '../../packages/shared/src';
import { Main } from './src/Main';
import { PasswordForm } from './src/screens/PasswordForm';
import { api, canChooseServer, loadServer, loadTokens, saveTokens, setSignedOutHandler } from './src/api';
import { useServerField } from './src/ServerField';
import { ActionButton, Field, styles } from './src/ui';

function LoginScreen({ onDone }: { onDone: () => Promise<void> }) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const server = useServerField();
  return (
    <>
      <Text style={styles.title}>TurkPrep</Text>
      <Text style={styles.text}>O'quv markazingiz bergan login va parol bilan kiring.</Text>
      <Field label="Login" value={login} onChangeText={setLogin} textContentType="username" />
      <Field label="Parol" value={password} onChangeText={setPassword} secureTextEntry textContentType="password" />
      <ActionButton
        title="Kirish"
        onPress={async () => {
          if (!login.trim() || !password) throw new Error('Login va parolni kiriting');
          if (canChooseServer) await server.apply();
          await saveTokens(null);
          await saveTokens(await api<TokensDto>('POST', '/auth/login', { login: login.trim(), password, client: 'mobile' }));
          await onDone();
        }}
      />
      {canChooseServer ? server.field : null}
    </>
  );
}

function PasswordScreen({ onDone }: { onDone: () => Promise<void> }) {
  return (
    <>
      <Text style={styles.title}>Parolni almashtiring</Text>
      <PasswordForm onDone={onDone} />
    </>
  );
}

export default function App() {
  const [me, setMe] = useState<MeDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hasSession, setHasSession] = useState(false);

  const loadMe = useCallback(async () => {
    setMe(await api<MeDto>('GET', '/auth/me'));
    setError('');
  }, []);

  const restore = useCallback(async () => {
    try {
      await loadServer();
      const found = await loadTokens();
      setHasSession(found);
      if (found) await loadMe();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [loadMe]);

  useEffect(() => {
    setSignedOutHandler(() => {
      setMe(null);
      setHasSession(false);
      setError('');
    });
    void restore();
  }, [restore]);

  async function logout() {
    await api('POST', '/auth/logout').catch(() => {});
    await saveTokens(null);
    setMe(null);
    setHasSession(false);
    setError('');
  }

  function content() {
    if (loading) return <ActivityIndicator size="large" />;
    if (!me) {
      // Saqlangan sessiya bor, lekin server javob bermadi yoki markaz yopilgan
      if (hasSession && error) {
        return (
          <>
            <Text style={styles.error}>{error}</Text>
            <ActionButton title="Qayta urinish" onPress={loadMe} />
            <ActionButton title="Chiqish" secondary onPress={logout} />
          </>
        );
      }
      return <LoginScreen onDone={loadMe} />;
    }
    if (me.role === 'student' && !me.mustChangePassword) return null;
    if (me.role !== 'student') {
      return (
        <>
          <Text style={styles.text}>Bu ilova o'quvchilar uchun. Siz web paneldan foydalaning.</Text>
          <ActionButton title="Chiqish" secondary onPress={logout} />
        </>
      );
    }
    return <PasswordScreen onDone={loadMe} />;
  }

  const studentReady = !loading && me?.role === 'student' && !me.mustChangePassword;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe}>
        {studentReady ? (
          <Main me={me} onLogout={logout} />
        ) : (
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
              <View style={styles.gap}>{content()}</View>
            </ScrollView>
          </KeyboardAvoidingView>
        )}
        <StatusBar style="dark" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
