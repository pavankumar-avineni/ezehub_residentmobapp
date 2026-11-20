import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Linking } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Icon from '../components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../stores/authStore';
import { useTheme } from '../theme/ThemeContext';
import api from '../services/api';

function InfoRow({ icon, label, value, colors }) {
  return (
    <View style={[styles.infoRow, { borderBottomColor: colors.divider }]}>
      <View style={[styles.infoIconWrap, { backgroundColor: colors.primaryLight }]}>
        <Icon name={icon} size={14} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[styles.infoValue, { color: colors.text }]}>{value || '—'}</Text>
      </View>
    </View>
  );
}

function ThemeButton({ label, icon, isActive, onPress, colors }) {
  return (
    <TouchableOpacity
      style={[styles.themeBtn, { backgroundColor: isActive ? colors.primaryLight : colors.surface, borderColor: isActive ? colors.primary : colors.cardBorder }]}
      onPress={onPress}
    >
      <Icon name={icon} size={18} color={isActive ? colors.primary : colors.textMuted} />
      <Text style={[styles.themeBtnLabel, { color: isActive ? colors.primary : colors.textSecondary }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const { user, logout } = useAuthStore();
  const { colors, mode, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();

  const { data: profile } = useQuery({
    queryKey: ['resident-profile'],
    queryFn: async () => (await api.get('/resident/me')).data.data,
  });

  const handleLogout = async () => {
    try {
      const refreshToken = useAuthStore.getState().refreshToken;
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } catch {}
    logout();
  };

  const p = profile || {};

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 40, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Avatar Header */}
      <View style={styles.avatarSection}>
        <View style={[styles.avatar, { backgroundColor: colors.avatarBg }]}>
          <Text style={styles.avatarText}>{p.firstName?.[0]}{p.lastName?.[0]}</Text>
        </View>
        <Text style={[styles.name, { color: colors.text }]}>{p.firstName} {p.lastName}</Text>
        <Text style={[styles.role, { color: colors.primary }]}>Resident • {p.tenant?.name}</Text>
      </View>

      {/* Theme Toggle */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.primary }]}>Appearance</Text>
        <View style={styles.themeRow}>
          <ThemeButton label="Light" icon="sunny-outline" isActive={mode === 'light'} onPress={() => toggleTheme('light')} colors={colors} />
          <ThemeButton label="Dark" icon="moon-outline" isActive={mode === 'dark'} onPress={() => toggleTheme('dark')} colors={colors} />
          <ThemeButton label="Auto" icon="phone-portrait-outline" isActive={mode === 'system'} onPress={() => toggleTheme('system')} colors={colors} />
        </View>
      </View>

      {/* Personal Details */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.primary }]}>Personal</Text>
        <InfoRow icon="call-outline" label="Phone" value={p.phone} colors={colors} />
        <InfoRow icon="mail-outline" label="Email" value={p.email} colors={colors} />
        <InfoRow icon="person-outline" label="Gender" value={p.gender} colors={colors} />
        <InfoRow icon="water-outline" label="Blood Group" value={p.bloodGroup?.replace('_', ' ')} colors={colors} />
        <InfoRow icon="restaurant-outline" label="Food" value={p.foodPreference?.replace('_', ' ')} colors={colors} />
        <InfoRow icon="briefcase-outline" label="Occupation" value={p.occupation} colors={colors} />
        <InfoRow icon="business-outline" label="Company" value={p.company} colors={colors} />
      </View>

      {/* Room */}
      {p.bed && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>Room</Text>
          <InfoRow icon="business-outline" label="Building" value={p.bed?.room?.floor?.building?.name} colors={colors} />
          <InfoRow icon="layers-outline" label="Floor" value={p.bed?.room?.floor?.name} colors={colors} />
          <InfoRow icon="home-outline" label="Room" value={p.bed?.room?.name} colors={colors} />
          <InfoRow icon="bed-outline" label="Bed" value={p.bed?.label} colors={colors} />
        </View>
      )}

      {/* ID */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.primary }]}>ID & Documents</Text>
        <InfoRow icon="card-outline" label="ID Type" value={p.idProofType} colors={colors} />
        <InfoRow icon="document-text-outline" label="ID Number" value={p.idProofNumber} colors={colors} />
      </View>

      {/* Emergency */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.primary }]}>Emergency Contact</Text>
        <InfoRow icon="person-outline" label="Name" value={p.emergencyContact?.name} colors={colors} />
        <InfoRow icon="call-outline" label="Phone" value={p.emergencyContact?.phone} colors={colors} />
        <InfoRow icon="heart-outline" label="Relation" value={p.emergencyContact?.relation} colors={colors} />
      </View>

      {/* Documents */}
      {p.documents?.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>Documents</Text>
          {p.documents.map((doc) => (
            <TouchableOpacity key={doc.id} style={styles.docRow} onPress={() => Linking.openURL(doc.url)}>
              <Icon name="document-outline" size={16} color={colors.primary} />
              <Text style={[styles.docName, { color: colors.primary }]}>{doc.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Logout */}
      <TouchableOpacity style={[styles.logoutBtn, { backgroundColor: colors.error + '0D', borderColor: colors.error + '30' }]} onPress={handleLogout}>
        <Icon name="log-out-outline" size={18} color={colors.error} />
        <Text style={[styles.logoutText, { color: colors.error }]}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  avatarSection: { alignItems: 'center', marginBottom: 24 },
  avatar: { width: 76, height: 76, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  avatarText: { color: '#fff', fontSize: 26, fontWeight: '700' },
  name: { fontSize: 24, fontWeight: '800' },
  role: { fontSize: 13, fontWeight: '600', marginTop: 4 },

  card: { borderRadius: 18, padding: 18, marginBottom: 14, borderWidth: 1 },
  sectionTitle: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 14 },

  themeRow: { flexDirection: 'row', gap: 10 },
  themeBtn: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, gap: 6 },
  themeBtnLabel: { fontSize: 11, fontWeight: '600' },

  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 0.5 },
  infoIconWrap: { width: 30, height: 30, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  infoLabel: { fontSize: 10, fontWeight: '500', letterSpacing: 0.3 },
  infoValue: { fontSize: 14, fontWeight: '500', marginTop: 1 },

  docRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  docName: { fontSize: 13, fontWeight: '600' },

  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16, borderRadius: 14, borderWidth: 1, marginTop: 8 },
  logoutText: { fontSize: 15, fontWeight: '700' },
});
