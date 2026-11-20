import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../stores/authStore';
import { useTheme } from '../theme/ThemeContext';
import Icon from '../components/Icon';
import api from '../services/api';

const QUICK_ACTIONS = [
  { icon: 'wallet-outline', label: 'Rent', route: 'Rent' },
  { icon: 'chatbubbles-outline', label: 'Complaints', route: 'Complaints' },
  { icon: 'restaurant-outline', label: 'Food Menu', route: 'Menu' },
  { icon: 'pricetag-outline', label: 'Discounts', route: 'Discounts' },
  { icon: 'megaphone-outline', label: 'Promotions', route: 'Promotions' },
  { icon: 'people-outline', label: 'Visitors', route: 'Visitors' },
  { icon: 'build-outline', label: 'Maintenance', route: 'Maintenance' },
  { icon: 'notifications-outline', label: 'Alerts', route: 'Notifications' },
  { icon: 'person-outline', label: 'Profile', route: 'Profile' },
];

function QuickActionCard({ icon, label, onPress, colors, cardWidth }) {
  return (
    <TouchableOpacity
      style={[styles.actionCard, { width: cardWidth, backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
      onPress={onPress}
      activeOpacity={0.6}
    >
      <View style={[styles.actionIconWrap, { backgroundColor: colors.primaryLight }]}>
        <Icon name={icon} size={24} color={colors.primary} />
      </View>
      <Text style={[styles.actionLabel, { color: colors.text }]}>{label}</Text>
      <Icon name="chevron-forward" size={14} color={colors.chevron} style={{ opacity: 0.6 }} />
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

  const { data: profile, isLoading, refetch } = useQuery({
    queryKey: ['resident-profile'],
    queryFn: async () => {
      console.log('🏠 [HOME] Fetching profile...');
      const res = (await api.get('/resident/me')).data.data;
      console.log('🏠 [HOME] Profile loaded:', res?.firstName, res?.lastName);
      return res;
    },
    
  });

  const { data: rent } = useQuery({
    queryKey: ['resident-rent'],
    queryFn: async () => {
      console.log('🏠 [HOME] Fetching rent charges...');
      const res = (await api.get('/resident/rent')).data.data;
      console.log('🏠 [HOME] Rent charges:', res?.length || 0, 'items');
      return res;
    },
    
  });

  const pendingRent = rent?.filter(r => r.status === 'PENDING' || r.status === 'OVERDUE') || [];
  const totalDue = pendingRent.reduce((sum, r) => sum + Number(r.totalAmount || 0) - Number(r.paidAmount || 0), 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 20 }}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, { paddingHorizontal: pad }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greetLabel, { color: colors.textMuted }]}>Good {getTimeOfDay()}</Text>
            <Text style={[styles.greetName, { color: colors.text }]}>{user?.firstName}</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Profile')} style={[styles.avatarCircle, { backgroundColor: colors.avatarBg }]}>
            <Text style={styles.avatarText}>{user?.firstName?.[0]}</Text>
          </TouchableOpacity>
        </View>

        {/* Property Banner */}
        <View style={[styles.banner, { backgroundColor: colors.primary, marginHorizontal: pad }]}>
          <View style={styles.bannerLeft}>
            <Text style={[styles.bannerName, { color: colors.textOnPrimary }]}>{user?.tenant?.name || 'EzeHub'}</Text>
            <Text style={[styles.bannerRole, { color: colors.textOnPrimary + 'AA' }]}>Resident Portal</Text>
          </View>
          <View style={[styles.bannerLogo, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
            <Text style={[styles.bannerLogoText, { color: colors.textOnPrimary }]}>EZ</Text>
          </View>
        </View>

        {/* Room Card */}
        {profile?.bed && (
          <View style={[styles.roomCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder, marginHorizontal: pad }]}>
            <View style={styles.roomRow}>
              <View style={[styles.roomIcon, { backgroundColor: colors.primaryLight }]}>
                <Icon name="bed-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.roomTitle, { color: colors.text }]}>{profile.bed.room?.floor?.building?.name}</Text>
                <Text style={[styles.roomSub, { color: colors.textSecondary }]}>
                  {profile.bed.room?.floor?.name} • {profile.bed.room?.name} • Bed {profile.bed.label}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Rent Due Card */}
        {totalDue > 0 && (
          <TouchableOpacity
            onPress={() => navigation.navigate('Rent')}
            activeOpacity={0.7}
            style={[styles.rentCard, { backgroundColor: colors.error + '0D', borderColor: colors.error + '30', marginHorizontal: pad }]}
          >
            <View style={[styles.rentIcon, { backgroundColor: colors.error + '15' }]}>
              <Icon name="alert-circle" size={20} color={colors.error} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rentLabel, { color: colors.error }]}>Rent Due</Text>
              <Text style={[styles.rentAmount, { color: colors.text }]}>₹{totalDue.toLocaleString('en-IN')}</Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.error} />
          </TouchableOpacity>
        )}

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
              onPress={() => navigation.navigate(a.route)}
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
  avatarCircle: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 20, fontWeight: '700', color: '#fff' },
  banner: { borderRadius: 20, padding: 22, flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  bannerLeft: { flex: 1 },
  bannerName: { fontSize: 18, fontWeight: '700' },
  bannerRole: { fontSize: 12, marginTop: 4, fontWeight: '500' },
  bannerLogo: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  bannerLogoText: { fontSize: 18, fontWeight: '800' },
  roomCard: { borderRadius: 16, padding: 18, borderWidth: 1, marginBottom: 12 },
  roomRow: { flexDirection: 'row', alignItems: 'center' },
  roomIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  roomTitle: { fontSize: 15, fontWeight: '700' },
  roomSub: { fontSize: 12, marginTop: 3 },
  rentCard: { borderRadius: 16, padding: 18, borderWidth: 1, flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  rentIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  rentLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  rentAmount: { fontSize: 22, fontWeight: '800', marginTop: 2 },
  sectionHeader: { marginTop: 10, marginBottom: 14 },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  actionCard: { borderRadius: 16, padding: 18, borderWidth: 1, marginBottom: 14 },
  actionIconWrap: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  actionLabel: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
});
