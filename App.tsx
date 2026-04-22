import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import HomeScreen     from './src/screens/HomeScreen';
import FijosScreen    from './src/screens/FijosScreen';
import TarjetasScreen from './src/screens/TarjetasScreen';
import ConfigScreen   from './src/screens/ConfigScreen';
import { C, R } from './src/constants/theme';

const Tab = createBottomTabNavigator();

const TABS = [
  { name: 'Inicio',    component: HomeScreen,     emoji: '🏠' },
  { name: 'Fijos',     component: FijosScreen,    emoji: '📋' },
  { name: 'Tarjetas',  component: TarjetasScreen, emoji: '💳' },
  { name: 'Config',    component: ConfigScreen,   emoji: '⚙️' },
];

function TabIcon({ emoji, label, focused }: { emoji: string; label: string; focused: boolean }) {
  return (
    <View style={[st.tab, focused && st.tabOn]}>
      <Text style={{ fontSize: 20, lineHeight: 24 }}>{emoji}</Text>
      <Text style={[st.tabLabel, focused && st.tabLabelOn]}>{label}</Text>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Tab.Navigator screenOptions={{ headerShown: false, tabBarStyle: st.bar, tabBarShowLabel: false }}>
          {TABS.map(t => (
            <Tab.Screen key={t.name} name={t.name} component={t.component}
              options={{ tabBarIcon: ({ focused }) => <TabIcon emoji={t.emoji} label={t.name} focused={focused} /> }} />
          ))}
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  bar: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: C.border,
    height: Platform.OS === 'ios' ? 84 : 68,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  tab: { alignItems: 'center', gap: 3, paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.lg },
  tabOn: { backgroundColor: C.purplePastel },
  tabLabel: { fontSize: 9, fontWeight: '700', color: C.textHint },
  tabLabelOn: { color: C.purpleDark },
});
