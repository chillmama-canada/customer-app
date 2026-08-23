import { Pressable, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator, type BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { House, Calendar, MessageCircle, Gift, User, type LucideIcon } from 'lucide-react-native';
import { ChatStack, type ChatStackParamList } from './ChatStack';
import { ProfileStack } from './ProfileStack';
import { HomeScreen } from '../screens/HomeScreen';
import { BookingsScreen } from '../screens/BookingsScreen';
import { PerksScreen } from '../screens/PerksScreen';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';

export type AppTabParamList = {
  Home: undefined;
  Bookings: undefined;
  ChillChat: NavigatorScreenParams<ChatStackParamList>;
  Perks: undefined;
  Profile: undefined;
};

const ICONS: Record<keyof AppTabParamList, LucideIcon> = {
  Home: House,
  Bookings: Calendar,
  ChillChat: MessageCircle,
  Perks: Gift,
  Profile: User,
};

const TAB_LABELS: Record<keyof AppTabParamList, string> = {
  Home: 'Home',
  Bookings: 'Bookings',
  ChillChat: 'ChillChat',
  Perks: 'Perks',
  Profile: 'Profile',
};

const Tab = createBottomTabNavigator<AppTabParamList>();

// Pressable wrapper so each pill gets its own hit-slop and pressed-state
// dimming — design reference's floating pill tab bar (README "Bottom tab
// bar"), not the platform-default tab item.
function TabBarButton({ children, style, onPress, accessibilityState }: BottomTabBarButtonProps) {
  const selected = accessibilityState?.selected ?? false;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        style,
        tabBarStyles.item,
        selected && tabBarStyles.itemActive,
        pressed && tabBarStyles.itemPressed,
      ]}
      accessibilityState={accessibilityState}
    >
      {children}
    </Pressable>
  );
}

export function AppTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const Icon = ICONS[route.name as keyof AppTabParamList];
        return {
          // Home/Bookings/Perks are flat tabs (no nested stack) so they get
          // their own header here; ChillChat/Profile render nested stacks
          // that set their own header, which would otherwise double up.
          headerShown: route.name !== 'ChillChat' && route.name !== 'Profile' && route.name !== 'Home',
          headerTitle: TAB_LABELS[route.name],
          headerStyle: { backgroundColor: colors.butter },
          headerTintColor: colors.line,
          headerTitleStyle: { color: colors.line, fontFamily: fonts.bodyExtraBold },
          tabBarButton: (props) => <TabBarButton {...props} />,
          tabBarLabel: TAB_LABELS[route.name],
          tabBarLabelStyle: tabBarStyles.label,
          tabBarActiveTintColor: colors.box,
          tabBarInactiveTintColor: 'rgba(36, 31, 28, 0.72)',
          tabBarStyle: tabBarStyles.bar,
          tabBarBackground: () => <View style={tabBarStyles.barFill} />,
          tabBarItemStyle: tabBarStyles.itemStyle,
          tabBarIcon: ({ color, size }) => <Icon size={size - 2} color={color} strokeWidth={2.75} />,
        };
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Bookings" component={BookingsScreen} />
      <Tab.Screen name="ChillChat" component={ChatStack} />
      <Tab.Screen name="Perks" component={PerksScreen} />
      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  );
}

const tabBarStyles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
    height: 62,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.brand,
    paddingHorizontal: 6,
    paddingTop: 6,
    elevation: 0,
    shadowColor: 'transparent',
  },
  barFill: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: colors.brand,
  },
  itemStyle: {
    height: 50,
  },
  item: {
    flex: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    marginHorizontal: 1.5,
  },
  itemActive: {
    backgroundColor: colors.line,
  },
  itemPressed: {
    opacity: 0.85,
  },
  label: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 8.5,
  },
});
