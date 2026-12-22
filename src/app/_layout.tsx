import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LockGate } from '@/components/lock';
import { StoreProvider, useStore } from '@/store';
import { font } from '@/theme';

function Navigator() {
  const { c, scheme } = useStore();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.primary,
          headerTitleStyle: { fontFamily: font.semibold, color: c.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Invoices' }} />
        <Stack.Screen name="invoice/[id]" options={{ title: 'Edit' }} />
        <Stack.Screen name="view/[id]" options={{ title: 'Invoice' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold });
  // If fonts fail to load, carry on with the system font rather than a blank screen.
  if (!loaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <LockGate>
          <Navigator />
        </LockGate>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
