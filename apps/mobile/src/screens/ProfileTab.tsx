import { useColors } from '../theme';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MeDto } from '../../../../packages/shared/src';
import { canChooseServer, serverAddress } from '../api';
import { Icon, IconBubble, Page, Title, useComponentStyles } from '../components';
import { ActionButton } from '../ui';
import { PasswordForm } from './PasswordForm';

export function ProfileTab({ me, onLogout }: { me: MeDto; onLogout: () => Promise<void> }) {
  const colors = useColors();
  const styles = useScreenStyles();
  const ui = useComponentStyles();
  const [changing, setChanging] = useState(false);
  const [saved, setSaved] = useState(false);
  const initials = me.fullName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  return (
    <Page>
      <Title>Profil</Title>
      <View style={[ui.card, { alignItems: 'center' }]}>
        <View style={styles.avatar}><Text style={styles.initials}>{initials}</Text></View>
        <Text style={styles.name}>{me.fullName}</Text>
        <Text style={ui.muted}>{me.login}</Text>
      </View>

      <View style={[ui.card, ui.row]}>
        <IconBubble name="business-outline" tint={colors.blue} background={colors.blueSoft} />
        <View style={ui.flex}>
          <Text style={ui.muted}>O'quv markazi</Text>
          <Text style={ui.cardTitle}>{me.center?.name}</Text>
        </View>
      </View>

      <View style={ui.card}>
        <Pressable style={ui.row} onPress={() => { setChanging(!changing); setSaved(false); }} accessibilityRole="button">
          <IconBubble name="key-outline" tint={colors.amber} background={colors.amberSoft} />
          <Text style={[ui.cardTitle, ui.flex]}>Parolni almashtirish</Text>
          <Icon name={changing ? 'chevron-up' : 'chevron-down'} size={20} color={colors.faint} />
        </Pressable>
        {changing ? <View style={{ gap: 12, marginTop: 6 }}><PasswordForm onDone={async () => { setChanging(false); setSaved(true); }} /></View> : null}
        {saved ? <Text style={{ color: colors.green, fontWeight: '700' }}>✓ Parol almashtirildi</Text> : null}
      </View>

      {canChooseServer ? (
        <Text style={ui.muted}>Sinov versiyasi · server: {serverAddress()}. Manzilni o'zgartirish uchun akkauntdan chiqing.</Text>
      ) : null}
      <ActionButton title="Akkauntdan chiqish" secondary onPress={onLogout} />
    </Page>
  );
}

function useScreenStyles() {
  const colors = useColors();
  return useMemo(() => StyleSheet.create({
    avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.navy, borderWidth: 4, borderColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    initials: { color: '#fff', fontSize: 28, fontWeight: '900' },
    name: { fontSize: 20, fontWeight: '800', color: colors.text },
  }), [colors]);
}
