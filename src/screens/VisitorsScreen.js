import { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Linking,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import api, { getErrorMessage } from '../services/api';
import { useTheme } from '../theme/ThemeContext';
import { ENV } from '../config/env';
import { logAction, logScreen, generateTraceId } from '../utils/logger';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const SCREEN_NAME = 'VisitorsScreen';

const PURPOSE_CHIPS = ['Family', 'Friend', 'Delivery', 'Colleague', 'Technician'];

export default function VisitorsScreen() {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const [errors, setErrors] = useState({});

  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const submitIdempotencyKeyRef = useRef(generateTraceId());

  const rotateIdempotencyKey = useCallback((reason) => {
    const nextKey = generateTraceId();
    submitIdempotencyKeyRef.current = nextKey;
    logAction('visitors.idempotency.rotated', { reason, nextKey });
  }, []);

  useEffect(() => {
    logScreen(SCREEN_NAME, { action: 'mount' });
    return () => {
      logScreen(SCREEN_NAME, { action: 'unmount' });
    };
  }, []);

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['resident-visitors'],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('visitors.list.fetch.start', { traceId });
      const res = await api.get('/resident/visitors', { _traceId: traceId });
      const raw = res.data?.data ?? res.data;
      const list = Array.isArray(raw) ? raw : raw?.items || [];
      logAction('visitors.list.fetch.success', { traceId, count: list.length });
      return list;
    },
  });

  const resetForm = useCallback(() => {
    setName('');
    setPhone('');
    setPurpose('');
    setErrors({});
  }, []);

  const createMutation = useMutation({
    mutationFn: async ({ payload, idempotencyKey }) => {
      const traceId = generateTraceId();
      logAction('visitors.create.dispatch', { traceId, idempotencyKey });
      const res = await api.post('/resident/visitors', payload, {
        _traceId: traceId,
        idempotencyKey,
      });
      return res.data?.data ?? res.data;
    },
    onSuccess: () => {
      logAction('visitors.create.success');
      queryClient.invalidateQueries({ queryKey: ['resident-visitors'] });
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setShowForm(false);
      resetForm();
      rotateIdempotencyKey('submit_completed');
      Alert.alert('Done', 'Visitor pre-registered!');
    },
    onError: (err) => {
      logAction('visitors.create.failed', {
        status: err.response?.status,
        traceId: err.traceId,
      });
      Alert.alert('Error', getErrorMessage(err));
    },
  });

  const handleSubmit = () => {
    if (createMutation.isPending) return;
    const trimmedName = name.trim();
    const trimmedPurpose = purpose.trim();
    const nextErrors = {};

    if (trimmedName.length < 2) {
      nextErrors.name = 'Enter visitor name (min 2 characters)';
    }
    if (phone.length !== 10) {
      nextErrors.phone = 'Enter a valid 10-digit mobile number';
    }
    if (trimmedPurpose.length < 2) {
      nextErrors.purpose = 'Select or enter purpose of visit';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    createMutation.mutate({
      payload: { name: trimmedName, phone, purpose: trimmedPurpose },
      idempotencyKey: submitIdempotencyKeyRef.current,
    });
  };

  const visitors = data || [];

  const getStatusColor = (s) => {
    if (s === 'CHECKED_IN') return colors.success || '#16A34A';
    if (s === 'CHECKED_OUT') return colors.textMuted;
    if (s === 'VERIFIED' || s === 'APPROVED') return colors.primary;
    if (s === 'REJECTED' || s === 'CANCELLED') return colors.error;
    return colors.warning || '#D97706';
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
      <Text style={[styles.title, { color: colors.text }]}>Visitors</Text>

      {showForm ? (
        <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Visitor Name *</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                borderColor: errors.name ? colors.error : colors.inputBorder,
                color: colors.text,
              },
            ]}
            placeholder="e.g., Karthik"
            value={name}
            onChangeText={(val) => {
              setName(val);
              if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
              rotateIdempotencyKey('name_edited');
            }}
            placeholderTextColor={colors.textMuted}
          />
          {errors.name ? (
            <Text style={[styles.errorText, { color: colors.error }]}>{errors.name}</Text>
          ) : null}

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Mobile Number *</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                borderColor: errors.phone ? colors.error : colors.inputBorder,
                color: colors.text,
              },
            ]}
            placeholder="10-digit phone number"
            value={phone}
            onChangeText={(v) => {
              setPhone(v.replace(/\D/g, '').slice(0, 10));
              if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
              rotateIdempotencyKey('phone_edited');
            }}
            keyboardType="phone-pad"
            placeholderTextColor={colors.textMuted}
            maxLength={10}
          />
          {errors.phone ? (
            <Text style={[styles.errorText, { color: colors.error }]}>{errors.phone}</Text>
          ) : null}

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Purpose of Visit *</Text>
          <View style={styles.chipRow}>
            {PURPOSE_CHIPS.map((item) => {
              const active = purpose.toLowerCase() === item.toLowerCase();
              return (
                <TouchableOpacity
                  key={item}
                  activeOpacity={0.75}
                  onPress={() => {
                    setPurpose(item);
                    if (errors.purpose) setErrors((p) => ({ ...p, purpose: undefined }));
                    rotateIdempotencyKey('purpose_selected');
                  }}
                  style={[
                    styles.chip,
                    {
                      borderColor: active ? colors.primary : colors.inputBorder,
                      backgroundColor: active ? colors.primary + '18' : colors.inputBg,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? colors.primary : colors.text }]}>
                    {item}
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
                borderColor: errors.purpose ? colors.error : colors.inputBorder,
                color: colors.text,
              },
            ]}
            placeholder="Or describe purpose..."
            value={purpose}
            onChangeText={(val) => {
              setPurpose(val);
              if (errors.purpose) setErrors((p) => ({ ...p, purpose: undefined }));
              rotateIdempotencyKey('purpose_edited');
            }}
            placeholderTextColor={colors.textMuted}
          />
          {errors.purpose ? (
            <Text style={[styles.errorText, { color: colors.error }]}>{errors.purpose}</Text>
          ) : null}

          <View style={styles.formRow}>
            <TouchableOpacity
              style={[styles.cancelBtn, { backgroundColor: colors.divider }]}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                resetForm();
                setShowForm(false);
              }}
              disabled={createMutation.isPending}
            >
              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.submitBtn,
                { backgroundColor: colors.primary, opacity: createMutation.isPending ? 0.65 : 1 },
              ]}
              onPress={handleSubmit}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.textOnPrimary} />
              ) : (
                <Text style={[styles.submitText, { color: colors.textOnPrimary }]}>Register</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.addBtn, { borderColor: colors.primary + '60' }]}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            rotateIdempotencyKey('form_opened');
            setShowForm(true);
          }}
          activeOpacity={0.75}
        >
          <Icon name="person-add-outline" size={18} color={colors.primary} />
          <Text style={[styles.addText, { color: colors.primary }]}>Pre-register Visitor</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={visitors}
        keyExtractor={(i) => String(i.id)}
        refreshControl={
          <RefreshControl
            refreshing={isLoading || isRefetching}
            onRefresh={refetch}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const statusColor = getStatusColor(item.status);
          const passCode = item.passCode || item.otp || item.code;
          return (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              <View style={styles.cardRow}>
                <Text style={[styles.cardName, { color: colors.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={[styles.statusPill, { backgroundColor: statusColor + '15' }]}>
                  <Text style={[styles.statusText, { color: statusColor }]}>
                    {item.status?.replace(/_/g, ' ') || 'PENDING'}
                  </Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Text style={[styles.cardMeta, { color: colors.textMuted }]}>
                  {item.phone} • {item.purpose}
                </Text>
                {item.phone ? (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(`tel:${item.phone}`)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="call-outline" size={14} color={colors.primary} />
                  </TouchableOpacity>
                ) : null}
              </View>

              {passCode ? (
                <View style={[styles.passBadge, { backgroundColor: colors.primaryLight }]}>
                  <Icon name="key-outline" size={13} color={colors.primary} />
                  <Text style={[styles.passText, { color: colors.primary }]}>
                    Gate Pass: {passCode}
                  </Text>
                </View>
              ) : null}

              {item.checkInAt ? (
                <Text style={[styles.cardTime, { color: colors.textMuted }]}>
                  In: {new Date(item.checkInAt).toLocaleString(ENV.APP_LOCALE)}
                  {item.checkOutAt
                    ? ` • Out: ${new Date(item.checkOutAt).toLocaleString(ENV.APP_LOCALE)}`
                    : ''}
                </Text>
              ) : null}
            </View>
          );
        }}
        ListEmptyComponent={
          !isLoading ? (
            <Text style={[styles.empty, { color: colors.textMuted }]}>No visitors registered</Text>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  title: { fontSize: 24, fontWeight: '800', paddingHorizontal: 20, marginBottom: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 16, borderRadius: 14, padding: 16, borderWidth: 1.5, borderStyle: 'dashed' },
  addText: { fontWeight: '700', fontSize: 14 },
  formCard: { marginHorizontal: 20, borderRadius: 18, padding: 18, borderWidth: 1, marginBottom: 16 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 14, marginBottom: 12 },
  errorText: { fontSize: 12, marginTop: -8, marginBottom: 10 },
  formRow: { flexDirection: 'row', gap: 12 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  cancelText: { fontWeight: '600' },
  submitBtn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  submitText: { fontWeight: '700' },
  card: { borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardName: { fontSize: 15, fontWeight: '700', flex: 1, marginRight: 8 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '700' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardMeta: { fontSize: 12 },
  passBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 8,
  },
  passText: { fontSize: 12, fontWeight: '700' },
  cardTime: { fontSize: 11, marginTop: 6 },
  empty: { textAlign: 'center', marginTop: 50, fontSize: 14 },
});