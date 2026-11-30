import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  Linking,
  RefreshControl,
  ActivityIndicator,
  Alert,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Icon from '../components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../stores/authStore';
import { useTheme } from '../theme/ThemeContext';
import api, { getErrorMessage } from '../services/api';
import { logAction, logScreen, generateTraceId } from '../utils/logger';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const SCREEN_NAME = 'ProfileScreen';

const RELATION_CHIPS = ['Father', 'Mother', 'Spouse', 'Sibling', 'Friend', 'Guardian'];

function InfoRow({ icon, label, value, colors, isLast = false }) {
  return (
    <View
      style={[
        styles.infoRow,
        {
          borderBottomColor: colors.divider,
          borderBottomWidth: isLast ? 0 : 0.5,
        },
      ]}
    >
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
      activeOpacity={0.75}
      style={[
        styles.themeBtn,
        {
          backgroundColor: isActive ? colors.primaryLight : colors.surface,
          borderColor: isActive ? colors.primary : colors.cardBorder,
        },
      ]}
      onPress={onPress}
    >
      <Icon name={icon} size={18} color={isActive ? colors.primary : colors.textMuted} />
      <Text
        style={[
          styles.themeBtnLabel,
          { color: isActive ? colors.primary : colors.textSecondary },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const { logout } = useAuthStore();
  const { colors, mode, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [isEditingEmergency, setIsEditingEmergency] = useState(false);
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [ecRelation, setEcRelation] = useState('');
  const [ecErrors, setEcErrors] = useState({});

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
    refetch,
  } = useQuery({
    queryKey: ['resident-profile'],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('profile.fetch.start', { traceId });
      const res = (await api.get('/resident/me', { _traceId: traceId })).data.data;
      logAction('profile.fetch.success', { traceId, residentId: res?.id });
      return res;
    },
  });

  const updateEmergencyMutation = useMutation({
    mutationFn: async (payload) => {
      const traceId = generateTraceId();
      logAction('profile.emergency_contact.update.dispatch', { traceId });
      const res = await api.patch('/resident/me', payload, { _traceId: traceId });
      return res.data?.data ?? res.data;
    },
    onSuccess: () => {
      logAction('profile.emergency_contact.update.success');
      queryClient.invalidateQueries({ queryKey: ['resident-profile'] });
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsEditingEmergency(false);
      setEcErrors({});
      Alert.alert('Saved', 'Emergency contact updated successfully.');
    },
    onError: (err) => {
      logAction('profile.emergency_contact.update.failed', {
        status: err.response?.status,
        traceId: err.traceId,
      });
      Alert.alert('Error', getErrorMessage(err));
    },
  });

  const openEmergencyEdit = () => {
    const ec = profile?.emergencyContact || {};
    setEcName(ec.name || profile?.emergencyContactName || '');
    setEcPhone(ec.phone || profile?.emergencyContactPhone || '');
    setEcRelation(ec.relation || profile?.emergencyContactRelation || '');
    setEcErrors({});
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsEditingEmergency(true);
    logAction('profile.emergency_contact.edit_opened');
  };

  const cancelEmergencyEdit = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsEditingEmergency(false);
    setEcErrors({});
    logAction('profile.emergency_contact.edit_cancelled');
  };

  const handleSaveEmergency = () => {
    if (updateEmergencyMutation.isPending) return;
    const trimmedName = ecName.trim();
    const trimmedPhone = ecPhone.trim();
    const trimmedRelation = ecRelation.trim();
    const nextErrors = {};

    if (trimmedName.length < 2) {
      nextErrors.name = 'Enter emergency contact name';
    }
    if (!/^[+\d][\d\s-]{7,14}$/.test(trimmedPhone)) {
      nextErrors.phone = 'Enter a valid phone number';
    }
    if (!trimmedRelation) {
      nextErrors.relation = 'Select or enter relationship';
    }

    setEcErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    updateEmergencyMutation.mutate({
      emergencyContact: {
        name: trimmedName,
        phone: trimmedPhone,
        relation: trimmedRelation,
      },
      emergencyContactName: trimmedName,
      emergencyContactPhone: trimmedPhone,
      emergencyContactRelation: trimmedRelation,
    });
  };

  const handleLogout = async () => {
    try {
      const refreshToken = useAuthStore.getState().refreshToken;
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } catch {}
    logout();
  };

  const p = profile || {};
  const ecDisplay = {
    name: p.emergencyContact?.name || p.emergencyContactName,
    phone: p.emergencyContact?.phone || p.emergencyContactPhone,
    relation: p.emergencyContact?.relation || p.emergencyContactRelation,
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingBottom: 40,
        paddingHorizontal: 20,
      }}
      refreshControl={
        <RefreshControl
          refreshing={isLoading || isRefetching}
          onRefresh={refetch}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Avatar Header */}
      <View style={styles.avatarSection}>
        <View style={[styles.avatar, { backgroundColor: colors.avatarBg }]}>
          <Text style={styles.avatarText}>
            {p.firstName?.[0]}
            {p.lastName?.[0]}
          </Text>
        </View>
        <Text style={[styles.name, { color: colors.text }]}>
          {p.firstName} {p.lastName}
        </Text>
        <Text style={[styles.role, { color: colors.primary }]}>
          Resident • {p.tenant?.name}
        </Text>
      </View>

      {/* Theme Toggle */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.primary }]}>Appearance</Text>
        <View style={styles.themeRow}>
          <ThemeButton
            label="Light"
            icon="sunny-outline"
            isActive={mode === 'light'}
            onPress={() => toggleTheme('light')}
            colors={colors}
          />
          <ThemeButton
            label="Dark"
            icon="moon-outline"
            isActive={mode === 'dark'}
            onPress={() => toggleTheme('dark')}
            colors={colors}
          />
          <ThemeButton
            label="Auto"
            icon="phone-portrait-outline"
            isActive={mode === 'system'}
            onPress={() => toggleTheme('system')}
            colors={colors}
          />
        </View>
      </View>

      {/* Emergency Contact (Editable) */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.primary, marginBottom: 0 }]}>
            Emergency Contact
          </Text>
          {!isEditingEmergency ? (
            <TouchableOpacity
              onPress={openEmergencyEdit}
              activeOpacity={0.75}
              style={[styles.editPill, { backgroundColor: colors.primaryLight }]}
            >
              <Icon name="create-outline" size={14} color={colors.primary} />
              <Text style={[styles.editPillText, { color: colors.primary }]}>Edit</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {isEditingEmergency ? (
          <View style={{ marginTop: 14 }}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Contact Name *</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: ecErrors.name ? colors.error : colors.inputBorder,
                  color: colors.text,
                },
              ]}
              placeholder="e.g., Ramesh Kumar"
              placeholderTextColor={colors.textMuted}
              value={ecName}
              onChangeText={(val) => {
                setEcName(val);
                if (ecErrors.name) setEcErrors((prev) => ({ ...prev, name: undefined }));
              }}
            />
            {ecErrors.name ? (
              <Text style={[styles.errorText, { color: colors.error }]}>{ecErrors.name}</Text>
            ) : null}

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Phone Number *</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: ecErrors.phone ? colors.error : colors.inputBorder,
                  color: colors.text,
                },
              ]}
              placeholder="e.g., 9876543210"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              value={ecPhone}
              onChangeText={(val) => {
                setEcPhone(val);
                if (ecErrors.phone) setEcErrors((prev) => ({ ...prev, phone: undefined }));
              }}
            />
            {ecErrors.phone ? (
              <Text style={[styles.errorText, { color: colors.error }]}>{ecErrors.phone}</Text>
            ) : null}

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Relation *</Text>
            <View style={styles.chipRow}>
              {RELATION_CHIPS.map((rel) => {
                const active = ecRelation.toLowerCase() === rel.toLowerCase();
                return (
                  <TouchableOpacity
                    key={rel}
                    activeOpacity={0.75}
                    onPress={() => {
                      setEcRelation(rel);
                      if (ecErrors.relation) {
                        setEcErrors((prev) => ({ ...prev, relation: undefined }));
                      }
                    }}
                    style={[
                      styles.chip,
                      {
                        borderColor: active ? colors.primary : colors.inputBorder,
                        backgroundColor: active ? colors.primary + '18' : colors.inputBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.primary : colors.text },
                      ]}
                    >
                      {rel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: ecErrors.relation ? colors.error : colors.inputBorder,
                  color: colors.text,
                },
              ]}
              placeholder="Or type relation (e.g., Uncle)"
              placeholderTextColor={colors.textMuted}
              value={ecRelation}
              onChangeText={(val) => {
                setEcRelation(val);
                if (ecErrors.relation) setEcErrors((prev) => ({ ...prev, relation: undefined }));
              }}
            />
            {ecErrors.relation ? (
              <Text style={[styles.errorText, { color: colors.error }]}>{ecErrors.relation}</Text>
            ) : null}

            <View style={styles.formRow}>
              <TouchableOpacity
                style={[styles.cancelBtn, { backgroundColor: colors.divider }]}
                onPress={cancelEmergencyEdit}
                disabled={updateEmergencyMutation.isPending}
              >
                <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.submitBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: updateEmergencyMutation.isPending ? 0.65 : 1,
                  },
                ]}
                onPress={handleSaveEmergency}
                disabled={updateEmergencyMutation.isPending}
              >
                {updateEmergencyMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.textOnPrimary} />
                ) : (
                  <Text style={[styles.submitText, { color: colors.textOnPrimary }]}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={{ marginTop: 6 }}>
            <InfoRow icon="person-outline" label="Name" value={ecDisplay.name} colors={colors} />
            <InfoRow icon="call-outline" label="Phone" value={ecDisplay.phone} colors={colors} />
            <InfoRow
              icon="heart-outline"
              label="Relation"
              value={ecDisplay.relation}
              colors={colors}
              isLast
            />
          </View>
        )}
      </View>

      {/* Personal Details (Read-Only) */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.primary }]}>Personal</Text>
        <InfoRow icon="call-outline" label="Phone" value={p.phone} colors={colors} />
        <InfoRow icon="mail-outline" label="Email" value={p.email} colors={colors} />
        <InfoRow icon="person-outline" label="Gender" value={p.gender} colors={colors} />
        <InfoRow
          icon="water-outline"
          label="Blood Group"
          value={p.bloodGroup?.replace('_', ' ')}
          colors={colors}
        />
        <InfoRow
          icon="restaurant-outline"
          label="Food"
          value={p.foodPreference?.replace('_', ' ')}
          colors={colors}
        />
        <InfoRow icon="briefcase-outline" label="Occupation" value={p.occupation} colors={colors} />
        <InfoRow icon="business-outline" label="Company" value={p.company} colors={colors} isLast />
      </View>

      {/* Room (Read-Only) */}
      {p.bed && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>Room</Text>
          <InfoRow
            icon="business-outline"
            label="Building"
            value={p.bed?.room?.floor?.building?.name}
            colors={colors}
          />
          <InfoRow
            icon="layers-outline"
            label="Floor"
            value={p.bed?.room?.floor?.name}
            colors={colors}
          />
          <InfoRow icon="home-outline" label="Room" value={p.bed?.room?.name} colors={colors} />
          <InfoRow icon="bed-outline" label="Bed" value={p.bed?.label} colors={colors} isLast />
        </View>
      )}

      {/* ID (Read-Only) */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.primary }]}>ID & Documents</Text>
        <InfoRow icon="card-outline" label="ID Type" value={p.idProofType} colors={colors} />
        <InfoRow
          icon="document-text-outline"
          label="ID Number"
          value={p.idProofNumber}
          colors={colors}
          isLast
        />
      </View>

      {/* Documents */}
      {p.documents?.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>Documents</Text>
          {p.documents.map((doc) => (
            <TouchableOpacity
              key={doc.id}
              style={styles.docRow}
              onPress={() => Linking.openURL(doc.url)}
            >
              <Icon name="document-outline" size={16} color={colors.primary} />
              <Text style={[styles.docName, { color: colors.primary }]}>{doc.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Logout */}
      <TouchableOpacity
        style={[
          styles.logoutBtn,
          { backgroundColor: colors.error + '0D', borderColor: colors.error + '30' },
        ]}
        onPress={handleLogout}
      >
        <Icon name="log-out-outline" size={18} color={colors.error} />
        <Text style={[styles.logoutText, { color: colors.error }]}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  avatarSection: { alignItems: 'center', marginBottom: 24 },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarText: { color: '#fff', fontSize: 26, fontWeight: '700' },
  name: { fontSize: 24, fontWeight: '800' },
  role: { fontSize: 13, fontWeight: '600', marginTop: 4 },

  card: { borderRadius: 18, padding: 18, marginBottom: 14, borderWidth: 1 },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: 14,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  editPillText: { fontSize: 12, fontWeight: '700' },

  themeRow: { flexDirection: 'row', gap: 10 },
  themeBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 6,
  },
  themeBtnLabel: { fontSize: 11, fontWeight: '600' },

  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  infoIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  infoLabel: { fontSize: 10, fontWeight: '500', letterSpacing: 0.3 },
  infoValue: { fontSize: 14, fontWeight: '500', marginTop: 1 },

  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14, marginBottom: 12 },
  errorText: { fontSize: 12, marginTop: -8, marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  formRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  cancelBtn: { flex: 1, padding: 13, borderRadius: 12, alignItems: 'center' },
  cancelText: { fontWeight: '600' },
  submitBtn: { flex: 1, padding: 13, borderRadius: 12, alignItems: 'center' },
  submitText: { fontWeight: '700' },

  docRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  docName: { fontSize: 13, fontWeight: '600' },

  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 8,
  },
  logoutText: { fontSize: 15, fontWeight: '700' },
});