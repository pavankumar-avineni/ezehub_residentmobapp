import { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import Icon from '../components/Icon';
import api, { getErrorMessage } from '../services/api';
import { useTheme } from '../theme/ThemeContext';
import { ENV } from '../config/env';
import { logAction, logScreen, generateTraceId } from '../utils/logger';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const SCREEN_NAME = 'MaintenanceScreen';

const MAINTENANCE_CATEGORY_KEYWORDS = [
  'plumbing',
  'electrical',
  'furniture',
  'fixture',
  'wifi',
  'cleaning',
  'other',
];

export default function MaintenanceScreen() {
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [selectedPriorityId, setSelectedPriorityId] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState(null);
  const [errors, setErrors] = useState({});

  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const submitIdempotencyKeyRef = useRef(generateTraceId());

  const rotateIdempotencyKey = useCallback((reason) => {
    const nextKey = generateTraceId();
    submitIdempotencyKeyRef.current = nextKey;
    logAction('maintenance.idempotency.rotated', { reason, nextKey });
  }, []);

  useEffect(() => {
    logScreen(SCREEN_NAME, { action: 'mount' });
    return () => {
      logScreen(SCREEN_NAME, { action: 'unmount' });
    };
  }, []);

  const configQuery = useQuery({
    queryKey: ['resident-complaints-config'],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('maintenance.config.fetch.start', { traceId });
      const res = await api.get(ENV.COMPLAINTS_CONFIG_PATH, { _traceId: traceId });
      const raw = res.data?.data ?? res.data;
      return raw?.data ?? raw;
    },
  });

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['resident-maintenance'],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('maintenance.list.fetch.start', { traceId });
      const res = await api.get(ENV.COMPLAINTS_LIST_PATH, { _traceId: traceId });
      const raw = res.data?.data ?? res.data;
      const payload = raw?.data ?? raw;
      return Array.isArray(payload) ? payload : payload?.items || [];
    },
  });

  const resetForm = useCallback(() => {
    setSelectedCategoryId(null);
    setSelectedPriorityId(null);
    setTitle('');
    setDescription('');
    setPhotoUri(null);
    setErrors({});
  }, []);

  const pickPhotoFromLibrary = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Allow photo library access to attach an issue photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
    });
    if (!result.canceled && result.assets?.[0]) {
      logAction('maintenance.photo.picked', { source: 'gallery' });
      setPhotoUri(result.assets[0].uri);
      rotateIdempotencyKey('photo_attached');
    }
  };

  const takePhotoWithCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Allow camera access to take a photo of the issue.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
    });
    if (!result.canceled && result.assets?.[0]) {
      logAction('maintenance.photo.picked', { source: 'camera' });
      setPhotoUri(result.assets[0].uri);
      rotateIdempotencyKey('photo_captured');
    }
  };

  const createMutation = useMutation({
    mutationFn: async ({ payload, attachmentUri, idempotencyKey }) => {
      const traceId = generateTraceId();
      logAction('maintenance.submit.dispatch', {
        traceId,
        idempotencyKey,
        hasPhoto: Boolean(attachmentUri),
      });

      if (attachmentUri) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, val]) => {
          if (val !== null && val !== undefined) {
            formData.append(key, String(val));
          }
        });
        const filename = attachmentUri.split('/').pop() || 'maintenance.jpg';
        const ext = filename.split('.').pop() || 'jpg';
        const fileObj = {
          uri: attachmentUri,
          name: filename,
          type: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        };
        formData.append('attachment', fileObj);
        formData.append('attachments', fileObj);

        const res = await api.post(ENV.COMPLAINTS_LIST_PATH, formData, {
          _traceId: traceId,
          idempotencyKey,
        });
        const raw = res.data?.data ?? res.data;
        return raw?.data ?? raw;
      }

      const res = await api.post(ENV.COMPLAINTS_LIST_PATH, payload, {
        _traceId: traceId,
        idempotencyKey,
      });
      const raw = res.data?.data ?? res.data;
      return raw?.data ?? raw;
    },
    onSuccess: (created) => {
      const msgTemplate =
        configQuery.data?.messages?.complaintCreated || ENV.TXT_COMPLAINTS_SUCCESS;
      const ticketNum = created?.ticketNumber || created?.id || '';
      const alertBody = msgTemplate
        .replace('{ticketNumber}', String(ticketNum))
        .replace(/\s+/g, ' ')
        .trim();
      logAction('maintenance.submit.success', { ticketNumber: created?.ticketNumber });
      queryClient.invalidateQueries({ queryKey: ['resident-maintenance'] });
      queryClient.invalidateQueries({ queryKey: ['resident-complaints'] });
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setShowForm(false);
      resetForm();
      rotateIdempotencyKey('submit_completed');
      Alert.alert(ENV.TXT_DONE_TITLE, alertBody);
    },
    onError: (err) => {
      logAction('maintenance.submit.failed', {
        status: err.response?.status,
        traceId: err.traceId,
      });
      Alert.alert(ENV.TXT_ERROR_TITLE, getErrorMessage(err));
    },
  });

  if (configQuery.isLoading) {
    return (
      <View style={[styles.centerBox, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const config = configQuery.data;
  const allCategories = config?.categories || [];
  const maintenanceCategories = allCategories.filter((c) => {
    const text = `${c.code || ''} ${c.label || c.name || ''}`.toLowerCase();
    return MAINTENANCE_CATEGORY_KEYWORDS.some((kw) => text.includes(kw));
  });
  const displayCategories =
    maintenanceCategories.length > 0 ? maintenanceCategories : allCategories;
  const priorities = config?.priorities || [];

  const titleMin = config?.validation?.title?.minLength || 5;
  const titleMax = config?.validation?.title?.maxLength || 120;
  const descMin = config?.validation?.description?.minLength || 10;
  const descMax = config?.validation?.description?.maxLength || 2000;

  const allowedCategoryKeys = new Set(displayCategories.map((c) => c.id ?? c.code));
  const items = (data || []).filter((item) => {
    const catKey =
      typeof item.category === 'object'
        ? item.category?.id ?? item.category?.code
        : item.categoryId ?? item.category;
    return allowedCategoryKeys.size === 0 || allowedCategoryKeys.has(catKey);
  });

  const handleSubmit = () => {
    if (createMutation.isPending) return;
    const nextErrors = {};

    if (!selectedCategoryId) {
      nextErrors.category = 'Please select what needs fixing';
    }
    if (!selectedPriorityId) {
      nextErrors.priority = 'Please select urgency';
    }
    if (title.trim().length < titleMin) {
      nextErrors.title = `Title must be at least ${titleMin} characters`;
    }
    if (description.trim().length < descMin) {
      nextErrors.description = `Description must be at least ${descMin} characters`;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    createMutation.mutate({
      payload: {
        category: selectedCategoryId,
        categoryId: selectedCategoryId,
        priority: selectedPriorityId,
        priorityId: selectedPriorityId,
        title: title.trim(),
        description: description.trim(),
      },
      attachmentUri: photoUri,
      idempotencyKey: submitIdempotencyKeyRef.current,
    });
  };

  const resolveStatusMeta = (statusField) => {
    if (statusField && typeof statusField === 'object') {
      return {
        label: statusField.label || statusField.name || statusField.code,
        colorHex: statusField.colorHex || statusField.color || colors.primary,
      };
    }
    const matched = Array.isArray(config?.statuses)
      ? config.statuses.find((s) => (s.id ?? s.code) === statusField)
      : null;
    return {
      label: matched?.label || String(statusField || '').replace(/_/g, ' '),
      colorHex: matched?.colorHex || matched?.color || colors.primary,
    };
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
      <Text style={[styles.title, { color: colors.text }]}>Maintenance</Text>

      {showForm ? (
        <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Repair Type</Text>
          <View style={styles.chipRow}>
            {displayCategories.map((cat) => {
              const catKey = cat.id ?? cat.code;
              const active = selectedCategoryId === catKey;
              return (
                <TouchableOpacity
                  key={String(catKey)}
                  style={[
                    styles.chip,
                    {
                      borderColor: active ? colors.primary : colors.inputBorder,
                      backgroundColor: active ? colors.primary + '18' : colors.inputBg,
                    },
                  ]}
                  onPress={() => {
                    setSelectedCategoryId(catKey);
                    if (errors.category) setErrors((p) => ({ ...p, category: undefined }));
                    rotateIdempotencyKey('category_changed');
                  }}
                >
                  <Text style={[styles.chipText, { color: active ? colors.primary : colors.text }]}>
                    {cat.label || cat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {errors.category ? (
            <Text style={[styles.errorText, { color: colors.error }]}>{errors.category}</Text>
          ) : null}

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Urgency</Text>
          <View style={styles.chipRow}>
            {priorities.map((prio) => {
              const prioKey = prio.id ?? prio.code;
              const prioColor = prio.colorHex || prio.color || colors.primary;
              const active = selectedPriorityId === prioKey;
              return (
                <TouchableOpacity
                  key={String(prioKey)}
                  style={[
                    styles.chip,
                    {
                      borderColor: active ? prioColor : colors.inputBorder,
                      backgroundColor: active ? prioColor + '18' : colors.inputBg,
                    },
                  ]}
                  onPress={() => {
                    setSelectedPriorityId(prioKey);
                    if (errors.priority) setErrors((p) => ({ ...p, priority: undefined }));
                    rotateIdempotencyKey('priority_changed');
                  }}
                >
                  <Text style={[styles.chipText, { color: active ? prioColor : colors.text }]}>
                    {prio.label || prio.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {errors.priority ? (
            <Text style={[styles.errorText, { color: colors.error }]}>{errors.priority}</Text>
          ) : null}

          <View style={styles.labelRow}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              What needs fixing?
            </Text>
            <Text
              style={[
                styles.counterText,
                {
                  color:
                    title.trim().length >= titleMin
                      ? colors.success || '#16A34A'
                      : colors.textMuted,
                },
              ]}
            >
              {title.trim().length}/{titleMax} (min {titleMin})
            </Text>
          </View>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                borderColor: errors.title ? colors.error : colors.inputBorder,
                color: colors.text,
              },
            ]}
            placeholder="e.g., Bedroom door lock jammed"
            maxLength={titleMax}
            value={title}
            onChangeText={(val) => {
              setTitle(val);
              if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
              rotateIdempotencyKey('title_edited');
            }}
            placeholderTextColor={colors.textMuted}
          />
          {errors.title ? (
            <Text style={[styles.errorText, { color: colors.error }]}>{errors.title}</Text>
          ) : null}

          <View style={styles.labelRow}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Issue details</Text>
            <Text
              style={[
                styles.counterText,
                {
                  color:
                    description.trim().length >= descMin
                      ? colors.success || '#16A34A'
                      : colors.textMuted,
                },
              ]}
            >
              {description.trim().length}/{descMax} (min {descMin})
            </Text>
          </View>
          <TextInput
            style={[
              styles.input,
              styles.inputMulti,
              {
                backgroundColor: colors.inputBg,
                borderColor: errors.description ? colors.error : colors.inputBorder,
                color: colors.text,
              },
            ]}
            placeholder="Describe what happened and since when..."
            maxLength={descMax}
            value={description}
            onChangeText={(val) => {
              setDescription(val);
              if (errors.description) setErrors((p) => ({ ...p, description: undefined }));
              rotateIdempotencyKey('description_edited');
            }}
            multiline
            placeholderTextColor={colors.textMuted}
          />
          {errors.description ? (
            <Text style={[styles.errorText, { color: colors.error }]}>{errors.description}</Text>
          ) : null}

          {/* Photo Attachment (Maintenance Only) */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            Photo of Issue (optional)
          </Text>
          {photoUri ? (
            <View style={[styles.photoPreviewWrap, { borderColor: colors.inputBorder }]}>
              <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" />
              <TouchableOpacity
                style={[styles.removePhotoBtn, { backgroundColor: colors.error }]}
                onPress={() => setPhotoUri(null)}
              >
                <Icon name="close" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.photoActionRow}>
              <TouchableOpacity
                style={[
                  styles.photoPickBtn,
                  { borderColor: colors.inputBorder, backgroundColor: colors.inputBg },
                ]}
                onPress={takePhotoWithCamera}
                activeOpacity={0.75}
              >
                <Icon name="camera-outline" size={18} color={colors.primary} />
                <Text style={[styles.photoPickText, { color: colors.text }]}>Take Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.photoPickBtn,
                  { borderColor: colors.inputBorder, backgroundColor: colors.inputBg },
                ]}
                onPress={pickPhotoFromLibrary}
                activeOpacity={0.75}
              >
                <Icon name="image-outline" size={18} color={colors.primary} />
                <Text style={[styles.photoPickText, { color: colors.text }]}>Gallery</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.formRow}>
            <TouchableOpacity
              style={[styles.cancelBtn, { backgroundColor: colors.divider }]}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                resetForm();
                setShowForm(false);
              }}
            >
              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.primary }]}
              disabled={createMutation.isPending}
              onPress={handleSubmit}
            >
              <Text style={[styles.submitText, { color: colors.textOnPrimary }]}>
                {createMutation.isPending ? 'Sending...' : 'Submit'}
              </Text>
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
        >
          <Icon name="build-outline" size={18} color={colors.primary} />
          <Text style={[styles.addText, { color: colors.primary }]}>Request Maintenance</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={items}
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
          const isExpanded = expandedId === item.id;
          const statusMeta = resolveStatusMeta(item.status);
          const categoryLabel =
            typeof item.category === 'object' ? item.category?.label : item.category;
          const firstAttachment =
            item.attachments?.[0]?.url || item.attachmentUrl || item.imageUrl;

          return (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setExpandedId(isExpanded ? null : item.id);
              }}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
            >
              <View style={styles.cardRow}>
                <Text
                  style={[styles.cardTitle, { color: colors.text }]}
                  numberOfLines={isExpanded ? undefined : 1}
                >
                  {item.title}
                </Text>
                <View style={styles.cardRight}>
                  <View style={[styles.statusPill, { backgroundColor: statusMeta.colorHex + '15' }]}>
                    <Text style={[styles.statusText, { color: statusMeta.colorHex }]}>
                      {statusMeta.label}
                    </Text>
                  </View>
                  <Icon
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color={colors.textMuted}
                  />
                </View>
              </View>

              {isExpanded && item.description ? (
                <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
                  {item.description}
                </Text>
              ) : null}

              {isExpanded && firstAttachment ? (
                <Image
                  source={{ uri: firstAttachment }}
                  style={styles.cardAttachment}
                  resizeMode="cover"
                />
              ) : null}

              <Text style={[styles.cardMeta, { color: colors.textMuted }]}>
                {item.ticketNumber ? `${item.ticketNumber} • ` : ''}
                {categoryLabel ? `${categoryLabel} • ` : ''}
                {new Date(item.createdAt).toLocaleDateString(ENV.APP_LOCALE)}
              </Text>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          !isLoading ? (
            <Text style={[styles.empty, { color: colors.textMuted }]}>No maintenance requests yet</Text>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 24, fontWeight: '800', paddingHorizontal: 20, marginBottom: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 16, borderRadius: 14, padding: 16, borderWidth: 1.5, borderStyle: 'dashed' },
  addText: { fontWeight: '700', fontSize: 14 },
  formCard: { marginHorizontal: 20, borderRadius: 18, padding: 18, borderWidth: 1, marginBottom: 16 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  counterText: { fontSize: 11, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 14, marginBottom: 12 },
  inputMulti: { height: 90, textAlignVertical: 'top' },
  errorText: { fontSize: 12, marginTop: -6, marginBottom: 12 },
  photoActionRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  photoPickBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, paddingVertical: 12 },
  photoPickText: { fontSize: 13, fontWeight: '600' },
  photoPreviewWrap: { borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginBottom: 14, position: 'relative' },
  photoPreview: { width: '100%', height: 150 },
  removePhotoBtn: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  formRow: { flexDirection: 'row', gap: 12 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  cancelText: { fontWeight: '600' },
  submitBtn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  submitText: { fontWeight: '700' },
  card: { borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardTitle: { fontSize: 14, fontWeight: '600', flex: 1, marginRight: 8 },
  cardRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '700' },
  cardDesc: { fontSize: 13, lineHeight: 18, marginBottom: 8 },
  cardAttachment: { width: '100%', height: 140, borderRadius: 10, marginBottom: 8 },
  cardMeta: { fontSize: 11 },
  empty: { textAlign: 'center', marginTop: 50, fontSize: 14 },
});