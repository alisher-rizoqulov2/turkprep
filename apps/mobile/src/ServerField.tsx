import { useState } from 'react';
import { Text, View } from 'react-native';
import { checkServer, serverAddress, setServer } from './api';
import { ActionButton, Field, useUiStyles } from './ui';

/** Sinov yig'ilmasi uchun: kompyuter IP manzili o'zgarsa, APK'ni qayta yig'ish shart emas */
export function useServerField() {
  const styles = useUiStyles();
  const [address, setAddress] = useState(serverAddress);
  const [found, setFound] = useState('');

  const apply = async () => {
    setAddress(await setServer(address));
  };

  const field = (
    <View style={styles.card}>
      <Field
        label="Server manzili (sinov versiyasi)"
        value={address}
        onChangeText={(value) => {
          setAddress(value);
          setFound('');
        }}
        keyboardType="url"
        placeholder="192.168.1.5:3100"
      />
      {found ? <Text style={styles.cardDone}>{found}</Text> : null}
      <ActionButton
        title="Ulanishni tekshirish"
        secondary
        onPress={async () => {
          setFound('');
          await apply();
          await checkServer();
          setFound('✓ Server topildi');
        }}
      />
    </View>
  );

  return { field, apply };
}
