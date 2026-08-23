import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StyleSheet, Text, View } from 'react-native';

import { AuthProvider } from './src/auth/AuthContext';
import { getDatabase } from './src/db/database';
import AuthScreen from './src/screens/AuthScreen';
import TripListScreen from './src/screens/TripListScreen';
import TripDetailScreen from './src/screens/TripDetailScreen';
import { SyncProvider } from './src/sync/SyncContext';
import { Loading } from './src/ui/components';
import { theme } from './src/ui/theme';
import type { RootStackParamList } from './src/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  // The local database must exist before any screen reads from it, so migrations run once here
  // rather than being raced by whichever screen mounts first.
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    getDatabase()
      .then(() => setReady(true))
      .catch((e: unknown) =>
        setFailure(e instanceof Error ? e.message : 'Could not open local storage.'),
      );
  }, []);

  if (failure) {
    return (
      <SafeAreaProvider>
        <View style={styles.failure}>
          <Text style={styles.failureTitle}>Storage unavailable</Text>
          <Text style={styles.failureText}>{failure}</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  if (!ready) {
    return (
      <SafeAreaProvider>
        <View style={styles.safe}>
          <Loading />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <SyncProvider>
          <StatusBar style="dark" />
          <NavigationContainer>
            <Stack.Navigator
              screenOptions={{
                headerStyle: { backgroundColor: theme.colors.surface },
                headerTintColor: theme.colors.primary,
                headerTitleStyle: { color: theme.colors.text, fontSize: 17, fontWeight: '700' },
                headerShadowVisible: false,
                contentStyle: { backgroundColor: theme.colors.background },
              }}
            >
              <Stack.Screen name="Trips" component={TripListScreen} options={{ title: 'Your trips' }} />
              <Stack.Screen
                name="TripDetail"
                component={TripDetailScreen}
                options={({ route }) => ({ title: route.params.title })}
              />
              <Stack.Screen
                name="Auth"
                component={AuthScreen}
                options={{ presentation: 'modal', title: 'Sync your trips' }}
              />
            </Stack.Navigator>
          </NavigationContainer>
        </SyncProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  failure: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing(8),
    gap: theme.spacing(2),
    backgroundColor: theme.colors.background,
  },
  failureTitle: { ...theme.type.heading, color: theme.colors.text },
  failureText: { ...theme.type.body, color: theme.colors.muted, textAlign: 'center', lineHeight: 21 },
});
