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
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import { CardListSkeleton } from '../components/SkeletonLoader';
import api, { buildEndpoint, getErrorMessage } from '../services/api';
import { useTheme } from '../theme/ThemeContext';
import { ENV } from '../config/env';
import { logAction, logScreen, generateTraceId } from '../utils/logger';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const SCREEN_NAME = 'ComplaintsScreen';

function ComplaintCommentsSection({ complaintId, canComment, labels, colors }) {
  const [replyText, setReplyText] = useState('');
  const queryClient = useQueryClient();
  const commentIdempotencyKeyRef = useRef(generateTraceId());

  const commentsEndpoint = buildEndpoint(ENV.COMPLAINTS_COMMENTS_PATH, { id: complaintId });

  const commentsQuery = useQuery({
    queryKey: ['resident-complaint-comments', complaintId],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('complaint.comments.fetch.start', { traceId, complaintId });
      const res = await api.get(commentsEndpoint, { _traceId: traceId });
      const raw = res.data?.data ?? res.data;
      const payload = raw?.data ?? raw;
      const list = Array.isArray(payload) ? payload : payload?.items || [];
      logAction('complaint.comments.fetch.success', {
        traceId,
        complaintId,
        count: list.length,
      });
      return list;
    },
  });

  const postCommentMutation = useMutation({
    mutationFn: async ({ message, idempotencyKey }) => {
      const traceId = generateTraceId();
      logAction('complaint.comment.post.dispatch', {
        traceId,
        complaintId,
        idempotencyKey,
      });
      const res = await api.post(
        commentsEndpoint,
        { message },
        { _traceId: traceId, idempotencyKey }
      );
      const raw = res.data?.data ?? res.data;
      return raw?.data ?? raw;
    },
    onSuccess: () => {
      logAction('complaint.comment.post.success', { complaintId });
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setReplyText('');
      commentIdempotencyKeyRef.current = generateTraceId();
      queryClient.invalidateQueries({ queryKey: ['resident-complaint-comments', complaintId] });
    },
    onError: (err) => {
      logAction('complaint.comment.post.failed', {
        complaintId,
        status: err.response?.status,
        traceId: err.traceId,
        idempotencyKey: commentIdempotencyKeyRef.current,
      });
      Alert.alert(ENV.TXT_ERROR_TITLE, getErrorMessage(err));
    },
  });

  const handleSendReply = () => {
    const trimmed = replyText.trim();
    if (!trimmed || postCommentMutation.isPending) return;
    logAction('complaint.comment.send.pressed', {
      complaintId,
      length: trimmed.length,
      idempotencyKey: commentIdempotencyKeyRef.current,
    });
    postCommentMutation.mutate({
      message: trimmed,
      idempotencyKey: commentIdempotencyKeyRef.current,
    });
  };

  const comments = commentsQuery.data || [];

  return (
    <View style={[styles.commentsContainer, { borderTopColor: colors.divider }]}>
      <Text style={[styles.commentsHeader, { color: colors.textSecondary }]}>
        {labels.commentsHeaderLabel}
      </Text>

      {commentsQuery.isLoading ? (
        <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 8 }} />
      ) : commentsQuery.isError ? (
        <View style={styles.commentErrorRow}>
          <Text style={[styles.commentErrorText, { color: colors.error }]}>
            {getErrorMessage(commentsQuery.error)}
          </Text>
          <TouchableOpacity
            onPress={() => {
              logAction('complaint.comments.retry.pressed', { complaintId });
              commentsQuery.refetch();
            }}
          >
            <Text style={[styles.commentRetryText, { color: colors.primary }]}>
              {labels.retryButton}
            </Text>
          </TouchableOpacity>
        </View>
      ) : comments.length === 0 ? (
        <Text style={[styles.commentsEmpty, { color: colors.textMuted }]}>
          {labels.commentsEmptyMessage}
        </Text>
      ) : (
        <View style={styles.commentsList}>
          {comments.map((c) => (
            <View
              key={String(c.id)}
              style={[
                styles.commentBubble,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.inputBorder,
                },
              ]}
            >
              <View style={styles.commentMetaRow}>
                <Text style={[styles.commentAuthor, { color: colors.text }]}>
                  {c.authorName || c.user?.name}
                  {c.authorRole ? ` (${c.authorRole})` : ''}
                </Text>
                <Text style={[styles.commentTime, { color: colors.textMuted }]}>
                  {new Date(c.createdAt).toLocaleDateString(ENV.APP_LOCALE)}
                </Text>
              </View>
              <Text style={[styles.commentBody, { color: colors.textSecondary }]}>
                {c.message || c.comment || c.content}
              </Text>
            </View>
          ))}
        </View>
      )}

      {canComment ? (
        <View style={styles.replyRow}>
          <TextInput
            style={[
              styles.replyInput,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.inputBorder,
                color: colors.text,
              },
            ]}
            placeholder={labels.commentInputPlaceholder}
            placeholderTextColor={colors.textMuted}
            value={replyText}
            onChangeText={(val) => {
              setReplyText(val);
              commentIdempotencyKeyRef.current = generateTraceId();
            }}
          />
          <TouchableOpacity
            style={[styles.replySendBtn, { backgroundColor: colors.primary }]}
            disabled={postCommentMutation.isPending || replyText.trim().length === 0}
            onPress={handleSendReply}
          >
            {postCommentMutation.isPending ? (
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
            ) : (
              <Text style={[styles.replySendText, { color: colors.textOnPrimary }]}>
                {labels.commentSendButton}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

export default function ComplaintsScreen() {
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState(null);
  const [selectedPriorityId, setSelectedPriorityId] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState({});
  const [duplicateAlert, setDuplicateAlert] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const submitIdempotencyKeyRef = useRef(generateTraceId());

  const rotateIdempotencyKey = useCallback((reason) => {
    const nextKey = generateTraceId();
    submitIdempotencyKeyRef.current = nextKey;
    logAction('complaint.idempotency.rotated', { reason, nextKey });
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
      logAction('complaints.config.fetch.start', { traceId });
      const res = await api.get(ENV.COMPLAINTS_CONFIG_PATH, { _traceId: traceId });
      const raw = res.data?.data ?? res.data;
      const payload = raw?.data ?? raw;
      logAction('complaints.config.fetch.success', {
        traceId,
        version: payload?.version,
        categoriesCount: payload?.categories?.length,
        prioritiesCount: payload?.priorities?.length,
      });
      return payload;
    },
  });

  const complaintsQuery = useInfiniteQuery({
    queryKey: ['resident-complaints'],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const traceId = generateTraceId();
      logAction('complaints.list.fetch.start', {
        traceId,
        page: pageParam,
        limit: ENV.COMPLAINTS_PAGE_SIZE,
      });
      const res = await api.get(ENV.COMPLAINTS_LIST_PATH, {
        _traceId: traceId,
        params: {
          page: pageParam,
          limit: ENV.COMPLAINTS_PAGE_SIZE,
        },
      });
      const raw = res.data?.data ?? res.data;
      const payload = raw?.data ?? raw;
      const list = Array.isArray(payload) ? payload : payload?.items || [];
      const pagination = Array.isArray(payload) ? null : payload?.pagination || res.data?.pagination;
      logAction('complaints.list.fetch.success', {
        traceId,
        page: pageParam,
        count: list.length,
        hasNext: Boolean(pagination?.hasNext),
      });
      return { items: list, pagination };
    },
    getNextPageParam: (lastPage) =>
      lastPage?.pagination?.hasNext ? lastPage.pagination.page + 1 : undefined,
  });

  const resetForm = useCallback(() => {
    setSelectedCategoryId(null);
    setSelectedSubCategoryId(null);
    setSelectedPriorityId(null);
    setTitle('');
    setDescription('');
    setErrors({});
    setDuplicateAlert(null);
  }, []);

  const createMutation = useMutation({
    mutationFn: async ({ payload, idempotencyKey }) => {
      const traceId = generateTraceId();
      logAction('complaint.submit.dispatch', {
        traceId,
        idempotencyKey,
        forceCreate: payload.forceCreate,
      });
      const res = await api.post(ENV.COMPLAINTS_LIST_PATH, payload, {
        _traceId: traceId,
        idempotencyKey,
      });
      const raw = res.data?.data ?? res.data;
      return raw?.data ?? raw;
    },
    onSuccess: (created) => {
      const msgTemplate = configQuery.data?.messages?.complaintCreated || ENV.TXT_COMPLAINTS_SUCCESS;
      const ticketNum = created?.ticketNumber || created?.id || '';
      const alertBody = msgTemplate.replace('{ticketNumber}', String(ticketNum)).replace(/\s+/g, ' ').trim();
      logAction('complaint.submit.success', {
        ticketId: created?.id,
        ticketNumber: created?.ticketNumber,
      });
      queryClient.invalidateQueries({ queryKey: ['resident-complaints'] });
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setShowForm(false);
      resetForm();
      rotateIdempotencyKey('submit_completed');
      Alert.alert(ENV.TXT_DONE_TITLE, alertBody);
    },
    onError: (err) => {
      if (err.response?.status === ENV.HTTP_STATUS_CONFLICT) {
        const raw = err.response?.data?.data ?? err.response?.data;
        const conflictData = raw?.data ?? raw;
        logAction('complaint.duplicate.conflict_409', {
          traceId: err.traceId,
          conflictData,
        });
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setDuplicateAlert({
          isDuplicate: true,
          warningMessage: getErrorMessage(err),
          existingTicket: conflictData?.existingTicket,
        });
        return;
      }
      logAction('complaint.submit.failed', {
        status: err.response?.status,
        retryAfter: err.retryAfter,
        traceId: err.traceId,
        idempotencyKey: submitIdempotencyKeyRef.current,
      });
      Alert.alert(ENV.TXT_ERROR_TITLE, getErrorMessage(err));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async ({ ticketId, idempotencyKey }) => {
      const traceId = generateTraceId();
      const endpoint = buildEndpoint(ENV.COMPLAINTS_CANCEL_PATH, { id: ticketId });
      logAction('complaint.cancel.dispatch', { traceId, ticketId, idempotencyKey });
      const res = await api.post(endpoint, undefined, {
        _traceId: traceId,
        idempotencyKey,
      });
      const raw = res.data?.data ?? res.data;
      return raw?.data ?? raw;
    },
    onSuccess: (updated) => {
      const cancelMsg = configQuery.data?.messages?.complaintCancelled;
      logAction('complaint.cancel.success', {
        ticketId: updated?.id,
        status: updated?.status?.code ?? updated?.status,
      });
      queryClient.invalidateQueries({ queryKey: ['resident-complaints'] });
      if (cancelMsg) {
        Alert.alert(ENV.TXT_DONE_TITLE, cancelMsg);
      }
    },
    onError: (err) => {
      logAction('complaint.cancel.failed', {
        status: err.response?.status,
        traceId: err.traceId,
      });
      Alert.alert(ENV.TXT_ERROR_TITLE, getErrorMessage(err));
    },
    onSettled: () => {
      setCancellingId(null);
    },
  });

  const config = configQuery.data;

  const validate = () => {
    const titleRules = config.validation.title;
    const descRules = config.validation.description;
    const next = {};

    if (!selectedCategoryId) {
      next.category = config.labels.formCategoryLabel;
    }
    if (!selectedPriorityId) {
      next.priority = config.labels.formPriorityLabel;
    }
    if (title.trim().length < titleRules.minLength) {
      next.title = ENV.TXT_COMPLAINTS_TITLE_ERROR.replace('{min}', String(titleRules.minLength));
    }
    if (description.trim().length < descRules.minLength) {
      next.description = ENV.TXT_COMPLAINTS_DESC_ERROR.replace('{min}', String(descRules.minLength));
    }

    setErrors(next);
    return next;
  };

  const handleSubmit = async (forceCreate = false) => {
    if (createMutation.isPending) {
      logAction('complaint.submit.blocked_in_flight', {
        idempotencyKey: submitIdempotencyKeyRef.current,
      });
      return;
    }

    logAction('complaint.submit.pressed', {
      forceCreate,
      categoryId: selectedCategoryId,
      subCategoryId: selectedSubCategoryId,
      priorityId: selectedPriorityId,
      titleLength: title.trim().length,
      descriptionLength: description.trim().length,
    });

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      logAction('complaint.submit.invalid', { fields: Object.keys(nextErrors) });
      return;
    }

    const basePayload = {
      category: selectedCategoryId,
      categoryId: selectedCategoryId,
      subCategory: selectedSubCategoryId,
      subCategoryId: selectedSubCategoryId,
      priority: selectedPriorityId,
      priorityId: selectedPriorityId,
      title: title.trim(),
      description: description.trim(),
    };

    const dupEndpoint =
      config.duplicateDetection?.endpoint ||
      config.duplicateDetection?.path ||
      ENV.COMPLAINTS_DUPLICATE_CHECK_PATH;

    if (!forceCreate && config.duplicateDetection?.enabled !== false && dupEndpoint) {
      try {
        const traceId = generateTraceId();
        logAction('complaint.duplicate.check.start', { traceId, endpoint: dupEndpoint });
        const res = await api.post(dupEndpoint, basePayload, { _traceId: traceId });
        const raw = res.data?.data ?? res.data;
        const dupResult = raw?.data ?? raw;
        if (dupResult?.isDuplicate) {
          logAction('complaint.duplicate.detected', {
            existingTicket: dupResult.existingTicket,
          });
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setDuplicateAlert(dupResult);
          return;
        }
      } catch (err) {
        if (err.response?.status === 404) {
          logAction('complaint.duplicate.check.skipped_404', {
            endpoint: dupEndpoint,
            traceId: err.traceId,
          });
        } else {
          logAction('complaint.duplicate.check.failed', {
            status: err.response?.status,
            traceId: err.traceId,
          });
          Alert.alert(ENV.TXT_ERROR_TITLE, getErrorMessage(err));
          return;
        }
      }
    }

    createMutation.mutate({
      payload: { ...basePayload, forceCreate },
      idempotencyKey: submitIdempotencyKeyRef.current,
    });
  };

  const handleCancelTicket = (ticketId) => {
    if (cancellingId === ticketId || cancelMutation.isPending) return;
    const cancelKey = generateTraceId();
    logAction('complaint.cancel.pressed', { ticketId, idempotencyKey: cancelKey });
    setCancellingId(ticketId);
    cancelMutation.mutate({ ticketId, idempotencyKey: cancelKey });
  };

  if (configQuery.isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
        <Text style={[styles.title, { color: colors.text }]}>My complaints</Text>
        <CardListSkeleton count={4} />
      </View>
    );
  }

  if (configQuery.isError || !config) {
    return (
      <View style={[styles.centerBox, { backgroundColor: colors.background, paddingHorizontal: 24 }]}>
        <Text style={[styles.empty, { color: colors.textMuted }]}>
          {getErrorMessage(configQuery.error)}
        </Text>
        <TouchableOpacity
          onPress={() => {
            logAction('complaints.config.retry.pressed');
            configQuery.refetch();
          }}
        >
          <Text style={[styles.addText, { color: colors.primary }]}>{ENV.TXT_RETRY}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const labels = config.labels;
  const titleRules = config.validation.title;
  const descRules = config.validation.description;
  const activeCategory = config.categories.find(
    (c) => (c.id ?? c.code) === selectedCategoryId
  );
  const items = complaintsQuery.data?.pages?.flatMap((p) => p?.items || []) || [];
  const isSubmitting = createMutation.isPending;

  const resolveStatusMeta = (statusField) => {
    if (statusField && typeof statusField === 'object') {
      return {
        label: statusField.label || statusField.name || statusField.code,
        colorHex: statusField.colorHex || statusField.color || colors.primary,
      };
    }
    const matched = Array.isArray(config.statuses)
      ? config.statuses.find((s) => (s.id ?? s.code) === statusField)
      : null;
    return {
      label: matched?.label || String(statusField || '').replace(/_/g, ' '),
      colorHex: matched?.colorHex || matched?.color || colors.primary,
    };
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
      <Text style={[styles.title, { color: colors.text }]}>{labels.listTitle}</Text>

      {showForm ? (
        <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{labels.formCategoryLabel}</Text>
          <View style={styles.chipRow}>
            {config.categories.map((cat) => {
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
                    logAction('complaint.category.selected', { categoryId: catKey });
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setSelectedCategoryId(catKey);
                    setSelectedSubCategoryId(null);
                    setDuplicateAlert(null);
                    if (errors.category) setErrors((prev) => ({ ...prev, category: undefined }));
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
          {errors.category ? <Text style={[styles.errorText, { color: colors.error }]}>{errors.category}</Text> : null}

          {activeCategory?.subCategories?.length > 0 ? (
            <>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{labels.formSubCategoryLabel}</Text>
              <View style={styles.chipRow}>
                {activeCategory.subCategories.map((sub) => {
                  const subKey = sub.id ?? sub.code;
                  const active = selectedSubCategoryId === subKey;
                  return (
                    <TouchableOpacity
                      key={String(subKey)}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? colors.primary : colors.inputBorder,
                          backgroundColor: active ? colors.primary + '18' : colors.inputBg,
                        },
                      ]}
                      onPress={() => {
                        logAction('complaint.subcategory.selected', { subCategoryId: subKey });
                        setSelectedSubCategoryId(subKey);
                        setDuplicateAlert(null);
                        rotateIdempotencyKey('subcategory_changed');
                      }}
                    >
                      <Text style={[styles.chipText, { color: active ? colors.primary : colors.text }]}>
                        {sub.label || sub.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : null}

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{labels.formPriorityLabel}</Text>
          <View style={styles.chipRow}>
            {config.priorities.map((prio) => {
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
                    logAction('complaint.priority.selected', { priorityId: prioKey });
                    setSelectedPriorityId(prioKey);
                    if (errors.priority) setErrors((prev) => ({ ...prev, priority: undefined }));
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
          {errors.priority ? <Text style={[styles.errorText, { color: colors.error }]}>{errors.priority}</Text> : null}

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{labels.formTitleLabel}</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                borderColor: errors.title ? colors.error : colors.inputBorder,
                color: colors.text,
              },
            ]}
            placeholder={labels.formTitlePlaceholder}
            maxLength={titleRules.maxLength}
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              setDuplicateAlert(null);
              if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              rotateIdempotencyKey('title_edited');
            }}
            placeholderTextColor={colors.textMuted}
            returnKeyType="next"
          />
          {errors.title ? <Text style={[styles.errorText, { color: colors.error }]}>{errors.title}</Text> : null}

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{labels.formDescriptionLabel}</Text>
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
            placeholder={labels.formDescriptionPlaceholder}
            maxLength={descRules.maxLength}
            value={description}
            onChangeText={(value) => {
              setDescription(value);
              setDuplicateAlert(null);
              if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
              rotateIdempotencyKey('description_edited');
            }}
            multiline
            placeholderTextColor={colors.textMuted}
          />
          {errors.description ? <Text style={[styles.errorText, { color: colors.error }]}>{errors.description}</Text> : null}

          {duplicateAlert ? (
            <View style={[styles.duplicateBox, { borderColor: colors.warning, backgroundColor: colors.warning + '15' }]}>
              <Text style={[styles.duplicateTitle, { color: colors.text }]}>{duplicateAlert.warningMessage}</Text>
              {duplicateAlert.existingTicket ? (
                <Text style={[styles.duplicateMeta, { color: colors.textSecondary }]}>
                  {duplicateAlert.existingTicket.ticketNumber} • {duplicateAlert.existingTicket.statusLabel}
                </Text>
              ) : null}
              <View style={styles.formRow}>
                <TouchableOpacity
                  style={[styles.cancelBtn, { backgroundColor: colors.divider }]}
                  onPress={() => {
                    logAction('complaint.duplicate.dismissed');
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setDuplicateAlert(null);
                  }}
                >
                  <Text style={[styles.cancelText, { color: colors.textSecondary }]}>
                    {ENV.TXT_CANCEL}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.submitBtn, { backgroundColor: colors.primary }]}
                  disabled={isSubmitting}
                  onPress={() => handleSubmit(true)}
                >
                  <Text style={[styles.submitText, { color: colors.textOnPrimary }]}>
                    {labels.formSubmitAnywayButton}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          <View style={styles.formRow}>
            <TouchableOpacity
              style={[styles.cancelBtn, { backgroundColor: colors.divider }]}
              onPress={() => {
                logAction('complaints.form.cancel');
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                resetForm();
                setShowForm(false);
              }}
            >
              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>{ENV.TXT_CANCEL}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.primary }]}
              onPress={() => handleSubmit(false)}
              disabled={isSubmitting}
            >
              <Text style={[styles.submitText, { color: colors.textOnPrimary }]}>
                {isSubmitting ? ENV.TXT_SENDING : labels.formSubmitButton}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.addBtn, { borderColor: colors.primary + '60' }]}
          onPress={() => {
            logAction('complaints.form.open');
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            rotateIdempotencyKey('form_opened');
            setShowForm(true);
          }}
        >
          <Icon name="add" size={20} color={colors.primary} />
          <Text style={[styles.addText, { color: colors.primary }]}>{labels.formTitle}</Text>
        </TouchableOpacity>
      )}

      {complaintsQuery.isLoading ? (
        <CardListSkeleton count={4} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => String(i.id)}
          keyboardShouldPersistTaps="handled"
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (complaintsQuery.hasNextPage && !complaintsQuery.isFetchingNextPage) {
              logAction('complaints.list.next_page', {
                nextPage: complaintsQuery.data.pages.length + 1,
              });
              complaintsQuery.fetchNextPage();
            }
          }}
          refreshControl={
            <RefreshControl
              refreshing={complaintsQuery.isRefetching}
              onRefresh={() => {
                logAction('complaints.refresh');
                complaintsQuery.refetch();
              }}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const isExpanded = expandedId === item.id;
            const actions = Array.isArray(item.allowedActions) ? item.allowedActions : [];
            const canCancel = actions.includes(ENV.ACTION_CANCEL_TICKET);
            const canComment =
              actions.includes(ENV.ACTION_COMMENT_TICKET) ||
              !Array.isArray(item.allowedActions);
            const isCancelling = cancellingId === item.id;
            const statusMeta = resolveStatusMeta(item.status);
            const categoryLabel =
              typeof item.category === 'object' ? item.category?.label : item.category;

            return (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    const nextId = isExpanded ? null : item.id;
                    logAction('complaint.card.toggle', { id: item.id, expanded: !isExpanded });
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setExpandedId(nextId);
                  }}
                >
                  <View style={styles.cardRow}>
                    <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={isExpanded ? undefined : 1}>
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
                        size={16}
                        color={colors.textMuted}
                      />
                    </View>
                  </View>

                  {isExpanded && item.description ? (
                    <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>{item.description}</Text>
                  ) : null}

                  <Text style={[styles.cardMeta, { color: colors.textMuted }]}>
                    {item.ticketNumber ? `${item.ticketNumber} • ` : ''}
                    {categoryLabel} • {new Date(item.createdAt).toLocaleDateString(ENV.APP_LOCALE)}
                  </Text>
                </TouchableOpacity>

                {canCancel ? (
                  <TouchableOpacity
                    style={[styles.withdrawBtn, { borderColor: colors.error }]}
                    disabled={isCancelling}
                    onPress={() => handleCancelTicket(item.id)}
                  >
                    {isCancelling ? (
                      <ActivityIndicator size="small" color={colors.error} />
                    ) : (
                      <Text style={[styles.withdrawText, { color: colors.error }]}>
                        {labels.cancelTitle}
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : null}

                {isExpanded ? (
                  <ComplaintCommentsSection
                    complaintId={item.id}
                    canComment={canComment}
                    labels={labels}
                    colors={colors}
                  />
                ) : null}
              </View>
            );
          }}
          ListFooterComponent={
            complaintsQuery.isFetchingNextPage ? (
              <ActivityIndicator style={{ marginVertical: 12 }} color={colors.primary} />
            ) : null
          }
          ListEmptyComponent={
            complaintsQuery.isError ? (
              <View style={styles.errorBox}>
                <Text style={[styles.empty, { color: colors.textMuted }]}>
                  {getErrorMessage(complaintsQuery.error)}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    logAction('complaints.retry.pressed');
                    complaintsQuery.refetch();
                  }}
                >
                  <Text style={[styles.addText, { color: colors.primary }]}>{labels.retryButton}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={[styles.empty, { color: colors.textMuted }]}>{labels.listEmptyMessage}</Text>
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  title: { fontSize: 24, fontWeight: '800', paddingHorizontal: 20, marginBottom: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 16, borderRadius: 14, padding: 16, borderWidth: 1.5, borderStyle: 'dashed' },
  addText: { fontWeight: '700', fontSize: 14 },
  formCard: { marginHorizontal: 20, borderRadius: 18, padding: 18, borderWidth: 1, marginBottom: 16 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 14, marginBottom: 12 },
  inputMulti: { height: 90, textAlignVertical: 'top' },
  errorText: { fontSize: 12, marginTop: -6, marginBottom: 12 },
  duplicateBox: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 12, gap: 8 },
  duplicateTitle: { fontSize: 13, fontWeight: '700' },
  duplicateMeta: { fontSize: 12 },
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
  cardMeta: { fontSize: 11 },
  withdrawBtn: { marginTop: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  withdrawText: { fontSize: 12, fontWeight: '700' },
  commentsContainer: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, gap: 8 },
  commentsHeader: { fontSize: 12, fontWeight: '700' },
  commentsEmpty: { fontSize: 12, fontStyle: 'italic' },
  commentsList: { gap: 8 },
  commentBubble: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 4 },
  commentMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  commentAuthor: { fontSize: 11, fontWeight: '700' },
  commentTime: { fontSize: 10 },
  commentBody: { fontSize: 12, lineHeight: 17 },
  commentErrorRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  commentErrorText: { fontSize: 12, flex: 1 },
  commentRetryText: { fontSize: 12, fontWeight: '700' },
  replyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  replyInput: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13 },
  replySendBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  replySendText: { fontSize: 12, fontWeight: '700' },
  empty: { textAlign: 'center', marginTop: 50, fontSize: 14 },
  errorBox: { alignItems: 'center', gap: 12 },
});