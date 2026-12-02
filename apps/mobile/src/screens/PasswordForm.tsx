import { useState } from 'react';
import { Text } from 'react-native';
import { api } from '../api';
import { ActionButton, Field, useUiStyles } from '../ui';

export function PasswordForm({ onDone }: { onDone: () => Promise<void> }) {
  const styles = useUiStyles();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNext] = useState('');
  return (
    <>
      <Text style={styles.text}>Bu parolni o'quv markazingiz ko'ra oladi. Boshqa joyda ishlatadigan parolingizni qo'ymang.</Text>
      <Field label="Joriy parol" value={currentPassword} onChangeText={setCurrent} secureTextEntry />
      <Field label="Yangi parol (kamida 8 belgi)" value={newPassword} onChangeText={setNext} secureTextEntry />
      <ActionButton
        title="Saqlash"
        onPress={async () => {
          if (newPassword.length < 8) throw new Error("Yangi parol kamida 8 belgi bo'lishi kerak");
          await api('POST', '/auth/change-password', { currentPassword, newPassword });
          setCurrent('');
          setNext('');
          await onDone();
        }}
      />
    </>
  );
}
