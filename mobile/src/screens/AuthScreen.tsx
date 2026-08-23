import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { API_BASE_URL } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { countPendingChanges } from '../db/repository';
import { Button, ErrorBanner, Field } from '../ui/components';
import { theme } from '../ui/theme';
import type { RootStackParamList } from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Auth'>;

/**
 * Reached from the "Log in" affordance, never as a gate — the app is fully usable without ever
 * opening this screen.
 */
export default function AuthScreen({ navigation }: Props) {
  const { login, register, submitting, error, clearError, googleEnabled } = useAuth();

  const [registering, setRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(0);

  React.useEffect(() => {
    void countPendingChanges().then(setPending);
  }, []);

  const canSubmit =
    email.trim().length > 0 && password.length > 0 && (!registering || name.trim().length > 0);

  const onSubmit = async () => {
    if (!canSubmit || submitting) return;
    const ok = registering
      ? await register(email, name, password)
      : await login(email, password);
    // Sync starts automatically on sign-in; going back reveals it in progress on the trip list.
    if (ok) navigation.goBack();
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.brand}>Wanderly</Text>
        <Text style={styles.tagline}>
          {registering ? 'Create an account to sync and back up.' : 'Log in to sync and back up.'}
        </Text>

        {pending > 0 ? (
          <View style={styles.pendingNote}>
            <Text style={styles.pendingText}>
              {pending} thing{pending === 1 ? '' : 's'} on this device will be saved to your account.
              Anything already on the account stays — nothing is replaced.
            </Text>
          </View>
        ) : null}

        {error ? <ErrorBanner message={error} /> : null}

        <View style={styles.form}>
          {registering ? (
            <Field
              label="Name"
              value={name}
              onChangeText={(t) => {
                setName(t);
                clearError();
              }}
              autoCapitalize="words"
              textContentType="name"
            />
          ) : null}

          <Field
            label="Email"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              clearError();
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
          />

          <Field
            label="Password"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              clearError();
            }}
            secureTextEntry
            autoCapitalize="none"
            onSubmitEditing={() => void onSubmit()}
            returnKeyType="go"
            hint={
              registering
                ? 'At least 10 characters, with upper and lower case, a number and a symbol.'
                : undefined
            }
          />

          <Button
            title={registering ? 'Create account' : 'Log in'}
            onPress={() => void onSubmit()}
            disabled={!canSubmit}
            loading={submitting}
          />

          <Button
            title={registering ? 'Already have an account? Log in' : 'New here? Create an account'}
            variant="outline"
            onPress={() => {
              setRegistering((r) => !r);
              clearError();
            }}
          />

          <Button title="Keep using without an account" variant="outline" onPress={() => navigation.goBack()} />
        </View>

        {googleEnabled ? (
          <Text style={styles.note}>
            Google Sign-In is enabled on the server, but it needs native code Expo Go doesn&apos;t
            include. Use email and password here, or make a development build to test it.
          </Text>
        ) : null}

        <Text style={styles.endpoint} numberOfLines={2}>
          API: {API_BASE_URL}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: theme.colors.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: theme.spacing(6), gap: theme.spacing(2) },
  brand: { fontSize: 34, fontWeight: '800', color: theme.colors.primary, textAlign: 'center' },
  tagline: {
    fontSize: 15,
    color: theme.colors.muted,
    textAlign: 'center',
    marginBottom: theme.spacing(4),
  },
  pendingNote: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing(3),
    marginBottom: theme.spacing(2),
  },
  pendingText: { fontSize: 13, color: theme.colors.primaryDark, lineHeight: 19 },
  form: { gap: theme.spacing(4) },
  note: {
    marginTop: theme.spacing(4),
    fontSize: 12,
    color: theme.colors.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
  endpoint: { marginTop: theme.spacing(6), fontSize: 11, color: theme.colors.muted, textAlign: 'center' },
});
