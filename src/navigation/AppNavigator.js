import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import Icon from '../components/Icon';
import { ENV } from '../config/env';
import { logAction, logScreen } from '../utils/logger';

import HomeScreen from '../screens/HomeScreen';
import RentScreen from '../screens/RentScreen';
import PayScreen from '../screens/PayScreen';
import ComplaintsScreen from '../screens/ComplaintsScreen';
import VisitorsScreen from '../screens/VisitorsScreen';
import MaintenanceScreen from '../screens/MaintenanceScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import OffersScreen from '../screens/OffersScreen';
import MenuScreen from '../screens/MenuScreen';
import DiscountsScreen from '../screens/DiscountsScreen';
import PromotionsScreen from '../screens/PromotionsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Logs every screen the user lands on, every tab tap, and every "back"
// (the header arrow AND the phone's back button both fire beforeRemove).
const tabLogListeners = ({ route }) => ({
  focus: () => logScreen(route.name),
  tabPress: () => logAction('tab.press', { tab: route.name }),
});

const stackLogListeners = ({ route }) => ({
  focus: () => logScreen(route.name),
  beforeRemove: () => logAction('navigation.back', { from: route.name }),
});

function HomeStack() {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenListeners={stackLogListeners}
      screenOptions={{
        // Native header = in-app back arrow, and it handles the status-bar safe area
        headerShown: true,
        headerTitle: '',
        headerShadowVisible: false,
        headerTintColor: colors.primary,
        headerStyle: { backgroundColor: colors.background },
        animation: ENV.UI_STACK_ANIMATION,
      }}
    >
      <Stack.Screen name="HomeMain" component={HomeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Maintenance" component={MaintenanceScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Visitors" component={VisitorsScreen} />
      <Stack.Screen name="Offers" component={OffersScreen} />
      <Stack.Screen name="Menu" component={MenuScreen} />
      <Stack.Screen name="Discounts" component={DiscountsScreen} />
      <Stack.Screen name="Promotions" component={PromotionsScreen} />
    </Stack.Navigator>
  );
}

export function AppNavigator() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = ENV.UI_TAB_BAR_HEIGHT + Math.max(insets.bottom, ENV.UI_TAB_BAR_MIN_INSET_HEIGHT);

  return (
    <Tab.Navigator
      screenListeners={tabLogListeners}
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color }) => {
          let iconName;
          if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'Rent') iconName = focused ? 'wallet' : 'wallet-outline';
          else if (route.name === 'Pay') iconName = focused ? 'qr-code' : 'qr-code-outline';
          else if (route.name === 'Complaints') iconName = focused ? 'chatbubbles' : 'chatbubbles-outline';
          else if (route.name === 'Profile') iconName = focused ? 'person' : 'person-outline';
          return (
            <View style={{ alignItems: 'center' }}>
              {focused && (
                <View
                  style={{
                    width: ENV.UI_TAB_DOT_SIZE,
                    height: ENV.UI_TAB_DOT_SIZE,
                    borderRadius: ENV.UI_TAB_DOT_SIZE / 2,
                    backgroundColor: colors.primary,
                    marginBottom: ENV.UI_TAB_DOT_GAP,
                  }}
                />
              )}
              <Icon name={iconName} size={ENV.UI_TAB_ICON_SIZE} color={color} />
            </View>
          );
        },
        headerShown: false,
        tabBarActiveTintColor: colors.tabActive,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopWidth: ENV.UI_TAB_BAR_BORDER_WIDTH,
          borderTopColor: colors.divider,
          height: tabBarHeight,
          paddingTop: ENV.UI_TAB_BAR_PADDING_TOP,
          paddingBottom: Math.max(insets.bottom, ENV.UI_TAB_BAR_MIN_INSET_PADDING),
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarLabelStyle: {
          fontSize: ENV.UI_TAB_LABEL_SIZE,
          fontWeight: ENV.UI_TAB_LABEL_WEIGHT,
          marginTop: ENV.UI_TAB_LABEL_GAP,
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeStack} />
      <Tab.Screen name="Rent" component={RentScreen} />
      <Tab.Screen name="Pay" component={PayScreen} options={{ tabBarLabel: ENV.UI_TAB_LABEL_PAY }} />
      <Tab.Screen name="Complaints" component={ComplaintsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}