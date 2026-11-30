import { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../stores/authStore';
import { useTheme } from '../theme/ThemeContext';
import Icon from '../components/Icon';
import api from '../services/api';
import { logAction, logScreen, generateTraceId } from '../utils/logger';

const SCREEN_NAME = 'HomeScreen';

const QUICK_ACTIONS = [
  { icon: 'wallet-outline', label: 'Rent', route: 'Rent' },
  { icon: 'chatbubbles-outline', label: 'Complaints', route: 'Complaints' },
  { icon: 'restaurant-outline', label: 'Food Menu', route: 'Menu' },
  { icon: 'pricetag-outline', label: 'Discounts', route: 'Discounts' },
  { icon: 'megaphone-outline', label: 'Promotions', route: 'Promotions' },
  { icon: 'people-outline', label: 'Visitors', route: 'Visitors' },
  { icon: 'build-outline', label: 'Maintenance', route: 'Maintenance' },
  { icon: 'notifications-outline', label: 'Alerts', route: 'Notifications' },
];

function QuickActionCard({ icon, label, onPress, colors, cardWidth }) {
  return (
    <TouchableOpacity
      style={[
        styles.actionCard,
        {
          width: cardWidth,
          backgroundColor: colors.surface,
          borderColor: colors.cardBorder,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.actionTopRow}>
        <View style={[styles.actionIconWrap, { backgroundColor: colors.primaryLight }]}>
          <Icon name={icon} size={22} color={colors.primary} />
        </View>
        <Icon name="chevron-forward" size={15} color={colors.chevron} style={{ opacity: 0.6 }} />
      </View>
      <Text style={[styles.actionLabel, { color: colors.text }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function HomeScreen({ navigation }) {
  const user = useAuthStore((s) => s.user);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const pad = 20;
  const gap = 14;
  const cardWidth = (width - pad * 2 - gap) / 2;

  useEffect(() => {
    logScreen(SCREEN_NAME, { action: 'mount' });
    return () => {
      logScreen(SCREEN_NAME, { action: 'unmount' });
    };
  }, []);

  const {
    data: profile,
    isLoading,
    isRefetching,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ['resident-profile'],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('home.profile.fetch.start', { traceId });
      const res = (await api.get('/resident/me', { _traceId: traceId })).data.data;
      logAction('home.profile.fetch.success', { traceId, residentId: res?.id });
      return res;
    },
  });

  const { data: rent, refetch: refetchRent } = useQuery({
    queryKey: ['resident-rent'],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('home.rent.fetch.start', { traceId });
      const res = (await api.get('/resident/rent', { _traceId: traceId })).data.data;
      logAction('home.rent.fetch.success', { traceId, count: res?.length || 0 });
      return res;
    },
  });

  const handleRefresh = () => {
    logAction('home.refresh');
    refetchProfile();
    refetchRent();
  };

  const pendingRent = rent?.filter((r) => r.status === 'PENDING' || r.status === 'OVERDUE') || [];
  const totalDue = pendingRent.reduce(
    (sum, r) => sum + Number(r.totalAmount || 0) - Number(r.paidAmount || 0),
    0
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={isLoading || isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, { paddingHorizontal: pad }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greetLabel, { color: colors.textMuted }]}>
              Good {getTimeOfDay()}
            </Text>
            <Text style={[styles.greetName, { color: colors.text }]}>{user?.firstName}</Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              logAction('home.avatar.pressed');
              navigation.navigate('Profile');
            }}
            activeOpacity={0.75}
            style={[styles.avatarCircle, { backgroundColor: colors.avatarBg }]}
          >
            <Text style={styles.avatarText}>{user?.firstName?.[0]}</Text>
          </TouchableOpacity>
        </View>

        {/* Property Banner */}
        <View style={[styles.banner, { backgroundColor: colors.primary, marginHorizontal: pad }]}>
          <View style={styles.bannerLeft}>
            <Text style={[styles.bannerName, { color: colors.textOnPrimary }]}>
              {user?.tenant?.name || 'EzeHub'}
            </Text>
            <Text style={[styles.bannerRole, { color: colors.textOnPrimary + 'AA' }]}>
              Resident Portal
            </Text>
          </View>
          <View style={[styles.bannerLogo, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
            <Text style={[styles.bannerLogoText, { color: colors.textOnPrimary }]}>EZ</Text>
          </View>
        </View>

        {/* Room Card */}
        {profile?.bed && (
          <View
            style={[
              styles.roomCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.cardBorder,
                marginHorizontal: pad,
              },
            ]}
          >
            <View style={styles.roomRow}>
              <View style={[styles.roomIcon, { backgroundColor: colors.primaryLight }]}>
                <Icon name="bed-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.roomTitle, { color: colors.text }]}>
                  {profile.bed.room?.floor?.building?.name}
                </Text>
                <Text style={[styles.roomSub, { color: colors.textSecondary }]}>
                  {profile.bed.room?.floor?.name} • {profile.bed.room?.name} • Bed{' '}
                  {profile.bed.label}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Rent Status Card */}
        {totalDue > 0 ? (
          <TouchableOpacity
            onPress={() => {
              logAction('home.rent_due.pressed', { totalDue });
              navigation.navigate('Rent');
            }}
            activeOpacity={0.75}
            style={[
              styles.rentCard,
              {
                backgroundColor: colors.error + '0D',
                borderColor: colors.error + '30',
                marginHorizontal: pad,
              },
            ]}
          >
            <View style={[styles.rentIcon, { backgroundColor: colors.error + '15' }]}>
              <Icon name="alert-circle" size={20} color={colors.error} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rentLabel, { color: colors.error }]}>Rent Due</Text>
              <Text style={[styles.rentAmount, { color: colors.text }]}>
                ₹{totalDue.toLocaleString('en-IN')}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.error} />
          </TouchableOpacity>
        ) : Array.isArray(rent) && rent.length > 0 ? (
          <TouchableOpacity
            onPress={() => {
              logAction('home.rent_paid.pressed');
              navigation.navigate('Rent');
            }}
            activeOpacity={0.75}
            style={[
              styles.rentPaidCard,
              {
                backgroundColor: (colors.success || '#16A34A') + '10',
                borderColor: (colors.success || '#16A34A') + '30',
                marginHorizontal: pad,
              },
            ]}
          >
            <Icon name="checkmark-circle" size={20} color={colors.success || '#16A34A'} />
            <Text style={[styles.rentPaidText, { color: colors.text }]}>
              All rent dues are cleared
            </Text>
            <Icon name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        ) : null}

        {/* Quick Actions */}
        <View style={[styles.sectionHeader, { paddingHorizontal: pad }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        </View>
        <View style={[styles.grid, { paddingHorizontal: pad, gap }]}>
          {QUICK_ACTIONS.map((a) => (
            <QuickActionCard
              key={a.route}
              icon={a.icon}
              label={a.label}
              onPress={() => {
                logAction('home.quick_action.pressed', { route: a.route });
                navigation.navigate(a.route);
              }}
              colors={colors}
              cardWidth={cardWidth}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  return 'Evening';
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  greetLabel: { fontSize: 13, fontWeight: '500', letterSpacing: 0.2 },
  greetName: { fontSize: 26, fontWeight: '800', marginTop: 2 },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '700', color: '#fff' },
  banner: {
    borderRadius: 20,
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  bannerLeft: { flex: 1 },
  bannerName: { fontSize: 18, fontWeight: '700' },
  bannerRole: { fontSize: 12, marginTop: 4, fontWeight: '500' },
  bannerLogo: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerLogoText: { fontSize: 18, fontWeight: '800' },
  roomCard: { borderRadius: 16, padding: 18, borderWidth: 1, marginBottom: 12 },
  roomRow: { flexDirection: 'row', alignItems: 'center' },
  roomIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  roomTitle: { fontSize: 15, fontWeight: '700' },
  roomSub: { fontSize: 12, marginTop: 3 },
  rentCard: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  rentIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  rentLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  rentAmount: { fontSize: 22, fontWeight: '800', marginTop: 2 },
  rentPaidCard: {
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  rentPaidText: { flex: 1, fontSize: 13, fontWeight: '600' },
  sectionHeader: { marginTop: 10, marginBottom: 14 },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  actionCard: { borderRadius: 16, padding: 16, borderWidth: 1 },
  actionTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  actionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: { fontSize: 14, fontWeight: '600' },
});