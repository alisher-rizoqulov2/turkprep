import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, useColorScheme, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { MeDto } from '../../packages/shared/src';
import { Main } from './src/Main';
import { colors, darkColors, PaletteContext } from './src/theme';
import * as storage from './src/storage';
import { Icon } from './src/components';
import { PasswordForm } from './src/screens/PasswordForm';
import { api, loadServer, loadTokens, saveTokens, setSignedOutHandler } from './src/api';
import { LoginScreen } from './src/screens/LoginScreen';
import { ActionButton, useUiStyles } from './src/ui';

function PasswordScreen({ onDone }: { onDone: () => Promise<void> }) {
  const styles = useUiStyles();
  return (
    <>
      <Text style={styles.title}>Parolni almashtiring</Text>
      <PasswordForm onDone={onDone} />
    </>
  );
}

type Theme = 'light' | 'dark';
const THEME_KEY = 'turkprep.theme';

export default function App() {
  const system = useColorScheme();
  const [choice, setChoice] = useState<Theme | null>(null);
  useEffect(() => {
    let current = true;
    void storage.getItemAsync(THEME_KEY).then((saved) => {
      if (current && (saved === 'light' || saved === 'dark')) setChoice((value) => value ?? saved);
    }).catch(() => {});
    return () => { current = false; };
  }, []);

  const theme = choice ?? (system === 'dark' ? 'dark' : 'light');
  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setChoice(next);
    void storage.setItemAsync(THEME_KEY, next).catch(() => {});
  }

  return (
    <PaletteContext.Provider value={theme === 'dark' ? darkColors : colors}>
      <AppContent theme={theme} onToggleTheme={toggle} />
    </PaletteContext.Provider>
  );
}

function AppContent({ theme, onToggleTheme }: { theme: Theme; onToggleTheme: () => void }) {
  const styles = useUiStyles();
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
        <View style={{ alignItems: 'flex-end', paddingHorizontal: 16 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'} onPress={onToggleTheme}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={theme === 'dark' ? 'sunny-outline' : 'moon-outline'} size={22} color={theme === 'dark' ? darkColors.text : colors.text} />
          </Pressable>
        </View>
        {studentReady ? (
          <Main me={me} onLogout={logout} />
        ) : (
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
              <View style={styles.gap}>{content()}</View>
            </ScrollView>
          </KeyboardAvoidingView>
        )}
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
