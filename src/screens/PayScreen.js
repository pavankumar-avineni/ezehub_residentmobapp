import { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import RazorpayCheckout from 'react-native-razorpay';
import Icon from '../components/Icon';
import api, { getErrorMessage } from '../services/api';
import { useTheme } from '../theme/ThemeContext';
import { ENV } from '../config/env';
import { logAction, logScreen, generateTraceId } from '../utils/logger';

const SCREEN_NAME = 'PayScreen';

export default function PayScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [selectedChargeId, setSelectedChargeId] = useState(null);
  const [transactionId, setTransactionId] = useState('');
  const [proofImage, setProofImage] = useState(null);
  const [payOnlineLoading, setPayOnlineLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const [copiedField, setCopiedField] = useState(null);

  const proofIdempotencyKeyRef = useRef(generateTraceId());
  const razorpayIdempotencyKeyRef = useRef(generateTraceId());

  const rotateProofKey = useCallback((reason) => {
    const nextKey = generateTraceId();
    proofIdempotencyKeyRef.current = nextKey;
    logAction('pay.proof.idempotency_rotated', { reason, nextKey });
  }, []);

  useEffect(() => {
    logScreen(SCREEN_NAME, { action: 'mount' });
    return () => {
      logScreen(SCREEN_NAME, { action: 'unmount' });
    };
  }, []);

  const {
    data: paymentConfig,
    isLoading: configLoading,
    refetch: refetchConfig,
  } = useQuery({
    queryKey: ['payment-config'],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('pay.config.fetch.start', { traceId });
      const res = (await api.get('/resident/rent/payment-config', { _traceId: traceId })).data.data;
      logAction('pay.config.fetch.success', {
        traceId,
        hasUpi: Boolean(res?.upiId),
        hasQr: Boolean(res?.qrUrl),
      });
      return res;
    },
  });

  const {
    data: charges,
    isLoading: chargesLoading,
    isRefetching: chargesRefetching,
    refetch: refetchCharges,
  } = useQuery({
    queryKey: ['resident-rent'],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('pay.charges.fetch.start', { traceId });
      const res = (await api.get('/resident/rent', { _traceId: traceId })).data.data;
      logAction('pay.charges.fetch.success', { traceId, count: res?.length || 0 });
      return res;
    },
  });

  const { data: recentPayments, refetch: refetchPayments } = useQuery({
    queryKey: ['resident-rent-payments'],
    queryFn: async () => {
      const traceId = generateTraceId();
      logAction('pay.history.fetch.start', { traceId });
      try {
        const res = (await api.get('/resident/rent/payments', { _traceId: traceId })).data.data;
        const list = Array.isArray(res) ? res : res?.items || [];
        logAction('pay.history.fetch.success', { traceId, count: list.length });
        return list;
      } catch {
        return [];
      }
    },
  });

  const pendingCharges = (charges || []).filter(
    (c) => c.status === 'PENDING' || c.status === 'PARTIAL' || c.status === 'OVERDUE'
  );

  // Auto-select when there is exactly one pending rent charge
  useEffect(() => {
    if (pendingCharges.length === 1 && !selectedChargeId) {
      const only = pendingCharges[0];
      const remaining = Number(only.totalAmount || 0) - Number(only.paidAmount || 0);
      setSelectedChargeId(only.id);
      setAmount(String(remaining));
    } else if (
      selectedChargeId &&
      !pendingCharges.some((c) => c.id === selectedChargeId)
    ) {
      setSelectedChargeId(null);
      setAmount('');
    }
  }, [pendingCharges, selectedChargeId]);

  const selectedCharge =
    pendingCharges.find((c) => c.id === selectedChargeId) || null;

  const handleCopy = async (fieldKey, value) => {
    if (!value) return;
    await Clipboard.setStringAsync(String(value));
    logAction('pay.copy.pressed', { field: fieldKey });
    setCopiedField(fieldKey);
    setTimeout(() => {
      setCopiedField((prev) => (prev === fieldKey ? null : prev));
    }, 2000);
  };

  const handleRefresh = () => {
    logAction('pay.refresh');
    refetchConfig();
    refetchCharges();
    refetchPayments();
  };

  const payMutation = useMutation({
    mutationFn: async ({ chargeId, txnId, paidAmount, proofUri, idempotencyKey }) => {
      const traceId = generateTraceId();
      logAction('pay.proof.submit.dispatch', {
        traceId,
        chargeId,
        idempotencyKey,
        hasProofImage: Boolean(proofUri),
      });
      const formData = new FormData();
      formData.append('transactionId', txnId);
      formData.append('paymentMethod', 'UPI');
      if (paidAmount) formData.append('amount', paidAmount);
      if (proofUri) {
        const filename = proofUri.split('/').pop() || 'proof.jpg';
        const ext = filename.split('.').pop() || 'jpg';
        formData.append('proof', { uri: proofUri, name: filename, type: `image/${ext}` });
      }
      return api.post(`/resident/rent/${chargeId}/pay`, formData, {
        _traceId: traceId,
        idempotencyKey,
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      logAction('pay.proof.submit.success');
      queryClient.invalidateQueries({ queryKey: ['resident-rent'] });
      queryClient.invalidateQueries({ queryKey: ['resident-rent-payments'] });
      Alert.alert(
        'Payment Proof Submitted',
        'Your PG admin will verify and confirm your payment shortly.'
      );
      setSelectedChargeId(null);
      setTransactionId('');
      setProofImage(null);
      setAmount('');
      rotateProofKey('submit_completed');
    },
    onError: (err) => {
      logAction('pay.proof.submit.failed', {
        status: err.response?.status,
        traceId: err.traceId,
      });
      Alert.alert('Error', getErrorMessage(err));
    },
  });

  const handlePayOnline = async () => {
    if (!selectedCharge || payOnlineLoading) return;
    setPayOnlineLoading(true);
    const traceId = generateTraceId();
    try {
      logAction('pay.online.create_order', {
        traceId,
        chargeId: selectedCharge.id,
        idempotencyKey: razorpayIdempotencyKeyRef.current,
      });
      const { data: orderData } = await api.post(
        '/payment/rent/create-order',
        { chargeId: selectedCharge.id },
        { _traceId: traceId, idempotencyKey: razorpayIdempotencyKeyRef.current }
      );
      const order = orderData.data;

      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: paymentConfig?.tenantName || 'Rent Payment',
        description: `Rent for ${getMonthName(selectedCharge.month)} ${selectedCharge.year}`,
        order_id: order.orderId,
        prefill: {},
        theme: { color: colors.primary },
      };

      const response = await RazorpayCheckout.open(options);
      logAction('pay.online.checkout_success', {
        traceId,
        paymentId: response.razorpay_payment_id,
      });

      await api.post(
        '/payment/rent/verify',
        {
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
          chargeId: selectedCharge.id,
        },
        { _traceId: traceId }
      );

      razorpayIdempotencyKeyRef.current = generateTraceId();
      queryClient.invalidateQueries({ queryKey: ['resident-rent'] });
      queryClient.invalidateQueries({ queryKey: ['resident-rent-payments'] });
      Alert.alert('Payment Successful', 'Your rent has been paid and verified automatically.');
      setSelectedChargeId(null);
    } catch (err) {
      logAction('pay.online.error', {
        traceId,
        message: err?.description || getErrorMessage(err),
      });
      if (err?.description) {
        Alert.alert('Payment Cancelled', err.description);
      } else {
        Alert.alert('Error', getErrorMessage(err));
      }
    } finally {
      setPayOnlineLoading(false);
    }
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert('Permission Required', 'Please allow access to your photo library');
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0]) {
      logAction('pay.proof.image_picked');
      setProofImage(result.assets[0].uri);
    }
  };

  const handleSubmit = () => {
    if (payMutation.isPending) return;
    if (!selectedCharge) return Alert.alert('Error', 'Select a rent charge to pay');
    if (!transactionId.trim()) {
      return Alert.alert('Error', 'Enter your Transaction ID / UTR number');
    }
    payMutation.mutate({
      chargeId: selectedCharge.id,
      txnId: transactionId.trim(),
      paidAmount: amount || null,
      proofUri: proofImage,
      idempotencyKey: proofIdempotencyKeyRef.current,
    });
  };

  const getPaymentStatusColor = (status) => {
    if (status === 'CONFIRMED' || status === 'PAID' || status === 'VERIFIED') {
      return colors.success || '#16A34A';
    }
    if (status === 'REJECTED' || status === 'FAILED') {
      return colors.error;
    }
    return colors.warning || '#D97706';
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl
          refreshing={configLoading || chargesLoading || chargesRefetching}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.screenTitle, { color: colors.text }]}>Pay Rent</Text>

      {/* Payment Config Card (QR preserved) */}
      <View style={[styles.payCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <Text style={[styles.payTitle, { color: colors.text }]}>
          Pay to: {paymentConfig?.tenantName || 'Your PG'}
        </Text>

        {paymentConfig?.qrUrl ? (
          <View style={styles.qrWrap}>
            <View style={[styles.qrFrame, { borderColor: colors.cardBorder }]}>
              <Image
                source={{ uri: paymentConfig.qrUrl }}
                style={styles.qrImage}
                resizeMode="contain"
              />
            </View>
            <Text style={[styles.scanLabel, { color: colors.textSecondary }]}>
              Scan with any UPI app to pay
            </Text>
          </View>
        ) : (
          <View style={[styles.qrWrap, styles.qrPlaceholder, { borderColor: colors.divider }]}>
            <Icon name="qr-code-outline" size={52} color={colors.textMuted} />
            <Text style={[styles.qrPlaceholderText, { color: colors.textMuted }]}>
              QR not configured
            </Text>
          </View>
        )}

        {paymentConfig?.upiId ? (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => handleCopy('upiId', paymentConfig.upiId)}
            style={[
              styles.upiBox,
              {
                backgroundColor: colors.primaryLight,
                borderColor: colors.primary + '40',
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.upiLabel, { color: colors.textSecondary }]}>UPI ID</Text>
              <Text style={[styles.upiId, { color: colors.primary }]}>{paymentConfig.upiId}</Text>
            </View>
            <View style={[styles.copyPill, { backgroundColor: colors.surface }]}>
              <Icon
                name={copiedField === 'upiId' ? 'checkmark' : 'copy-outline'}
                size={14}
                color={colors.primary}
              />
              <Text style={[styles.copyText, { color: colors.primary }]}>
                {copiedField === 'upiId' ? 'Copied' : 'Copy'}
              </Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {paymentConfig?.bankName ? (
          <View style={[styles.bankBox, { backgroundColor: colors.background }]}>
            <Text style={[styles.bankTitle, { color: colors.success || '#16A34A' }]}>
              Bank Transfer
            </Text>
            <BankRow label="Bank" value={paymentConfig.bankName} colors={colors} />
            <BankRow
              label="A/C No"
              value={paymentConfig.accountNumber}
              colors={colors}
              copied={copiedField === 'accountNumber'}
              onCopy={() => handleCopy('accountNumber', paymentConfig.accountNumber)}
            />
            <BankRow
              label="IFSC"
              value={paymentConfig.ifscCode}
              colors={colors}
              copied={copiedField === 'ifscCode'}
              onCopy={() => handleCopy('ifscCode', paymentConfig.ifscCode)}
            />
            <BankRow label="Name" value={paymentConfig.accountHolder} colors={colors} />
          </View>
        ) : null}

        {paymentConfig?.instructions && pendingCharges.length > 0 ? (
          <View style={[styles.instructionBox, { backgroundColor: colors.primaryLight }]}>
            <Icon name="information-circle-outline" size={16} color={colors.primary} />
            <Text style={[styles.instructionText, { color: colors.primary }]}>
              {paymentConfig.instructions}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Select Charge */}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Select Rent to Pay</Text>

      {pendingCharges.length === 0 ? (
        <View
          style={[
            styles.emptyBox,
            { backgroundColor: colors.surface, borderColor: colors.cardBorder },
          ]}
        >
          <Icon
            name="checkmark-circle-outline"
            size={40}
            color={colors.success || '#16A34A'}
          />
          <Text style={[styles.emptyText, { color: colors.success || '#16A34A' }]}>
            All rent is paid!
          </Text>
        </View>
      ) : (
        pendingCharges.map((charge) => {
          const remaining = Number(charge.totalAmount) - Number(charge.paidAmount);
          const isSelected = selectedCharge?.id === charge.id;
          return (
            <TouchableOpacity
              key={charge.id}
              activeOpacity={0.75}
              style={[
                styles.chargeOption,
                {
                  backgroundColor: colors.surface,
                  borderColor: isSelected ? colors.primary : colors.cardBorder,
                },
              ]}
              onPress={() => {
                setSelectedChargeId(charge.id);
                setAmount(String(remaining));
                rotateProofKey('charge_selected');
              }}
            >
              <View style={styles.chargeRow}>
                <Icon
                  name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={isSelected ? colors.primary : colors.textMuted}
                />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.chargePeriod, { color: colors.text }]}>
                    {getMonthName(charge.month)} {charge.year}
                  </Text>
                  <Text
                    style={[
                      styles.chargeStatus,
                      {
                        color:
                          charge.status === 'OVERDUE'
                            ? colors.error
                            : colors.warning || '#D97706',
                      },
                    ]}
                  >
                    {charge.status}
                  </Text>
                </View>
                <Text style={[styles.chargeAmount, { color: colors.text }]}>
                  ₹{remaining.toLocaleString('en-IN')}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}

      {/* Proof Submission Form */}
      {selectedCharge && (
        <View
          style={[
            styles.proofCard,
            { backgroundColor: colors.surface, borderColor: colors.cardBorder },
          ]}
        >
          <TouchableOpacity
            style={[styles.razorpayBtn, { backgroundColor: '#2563eb' }]}
            onPress={handlePayOnline}
            disabled={payOnlineLoading}
            activeOpacity={0.8}
          >
            {payOnlineLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Icon name="card-outline" size={20} color="#fff" />
                <Text style={styles.razorpayBtnText}>Pay Online (UPI / Card / Net Banking)</Text>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.orDivider}>
            <View style={[styles.orLine, { backgroundColor: colors.divider }]} />
            <Text style={[styles.orText, { color: colors.textMuted }]}>
              OR submit proof manually
            </Text>
            <View style={[styles.orLine, { backgroundColor: colors.divider }]} />
          </View>

          <Text style={[styles.proofTitle, { color: colors.text }]}>Submit Payment Proof</Text>

          <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
            Transaction ID / UTR *
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.inputBorder,
                color: colors.text,
              },
            ]}
            placeholder="Enter UPI Transaction ID"
            placeholderTextColor={colors.textMuted}
            value={transactionId}
            onChangeText={(val) => {
              setTransactionId(val);
              rotateProofKey('txn_edited');
            }}
          />

          <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Amount Paid</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.inputBorder,
                color: colors.text,
              },
            ]}
            placeholder="Amount"
            placeholderTextColor={colors.textMuted}
            keyboardType="numeric"
            value={amount}
            onChangeText={(val) => {
              setAmount(val);
              rotateProofKey('amount_edited');
            }}
          />

          <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
            Payment Screenshot (optional)
          </Text>
          <TouchableOpacity
            style={[styles.imagePicker, { borderColor: colors.inputBorder }]}
            onPress={pickImage}
            activeOpacity={0.75}
          >
            {proofImage ? (
              <Image source={{ uri: proofImage }} style={styles.proofPreview} />
            ) : (
              <View style={styles.imagePickerInner}>
                <Icon name="camera-outline" size={28} color={colors.textMuted} />
                <Text style={[styles.imagePickerText, { color: colors.textMuted }]}>
                  Tap to add screenshot
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.submitBtn,
              { backgroundColor: colors.primary, opacity: payMutation.isPending ? 0.6 : 1 },
            ]}
            onPress={handleSubmit}
            disabled={payMutation.isPending}
            activeOpacity={0.8}
          >
            {payMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Icon name="cloud-upload-outline" size={20} color="#fff" />
                <Text style={styles.submitText}>Submit Payment Proof</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Recent Payments History */}
      {Array.isArray(recentPayments) && recentPayments.length > 0 && (
        <View style={{ marginTop: 22 }}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Payments</Text>
          {recentPayments.slice(0, 5).map((p) => {
            const statusColor = getPaymentStatusColor(p.status);
            return (
              <View
                key={String(p.id)}
                style={[
                  styles.historyCard,
                  { backgroundColor: colors.surface, borderColor: colors.cardBorder },
                ]}
              >
                <View style={styles.historyTopRow}>
                  <Text style={[styles.historyAmount, { color: colors.text }]}>
                    ₹{Number(p.amount || 0).toLocaleString('en-IN')}
                  </Text>
                  <View style={[styles.historyPill, { backgroundColor: statusColor + '15' }]}>
                    <Text style={[styles.historyPillText, { color: statusColor }]}>
                      {String(p.status || 'SUBMITTED').replace(/_/g, ' ')}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.historyMeta, { color: colors.textMuted }]}>
                  {p.paymentMethod || 'UPI'}
                  {p.transactionId ? ` • UTR: ${p.transactionId}` : ''}
                  {p.createdAt
                    ? ` • ${new Date(p.createdAt).toLocaleDateString(ENV.APP_LOCALE)}`
                    : ''}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

function BankRow({ label, value, colors, onCopy, copied }) {
  if (!value) return null;
  return (
    <View style={styles.bankRow}>
      <Text style={[styles.bankLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={styles.bankValueRow}>
        <Text style={[styles.bankValue, { color: colors.text }]}>{value}</Text>
        {onCopy ? (
          <TouchableOpacity onPress={onCopy} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon
              name={copied ? 'checkmark' : 'copy-outline'}
              size={14}
              color={colors.primary}
            />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

function getMonthName(month) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[(month || 1) - 1];
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenTitle: { fontSize: 24, fontWeight: '800', marginBottom: 16 },
  payCard: { borderRadius: 16, padding: 20, marginBottom: 20, borderWidth: 1 },
  payTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center', marginBottom: 16 },
  qrWrap: { alignItems: 'center', marginBottom: 16 },
  qrFrame: { padding: 10, borderRadius: 16, borderWidth: 1, backgroundColor: '#fff' },
  qrImage: { width: 200, height: 200, borderRadius: 10 },
  scanLabel: { fontSize: 12, marginTop: 8, fontWeight: '500' },
  qrPlaceholder: { padding: 30, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed' },
  qrPlaceholderText: { marginTop: 8, fontSize: 13 },
  upiBox: {
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
  },
  upiLabel: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  upiId: { fontSize: 15, fontWeight: '700', marginTop: 3 },
  copyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  copyText: { fontSize: 12, fontWeight: '700' },
  bankBox: { borderRadius: 12, padding: 14, marginBottom: 12 },
  bankTitle: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  bankRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  bankLabel: { fontSize: 12 },
  bankValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bankValue: { fontSize: 12, fontWeight: '600' },
  instructionBox: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: 10, padding: 12, gap: 8 },
  instructionText: { flex: 1, fontSize: 12, lineHeight: 18 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  emptyBox: { alignItems: 'center', padding: 28, borderRadius: 16, borderWidth: 1 },
  emptyText: { fontSize: 14, fontWeight: '600', marginTop: 8 },
  chargeOption: { borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 2 },
  chargeRow: { flexDirection: 'row', alignItems: 'center' },
  chargePeriod: { fontSize: 14, fontWeight: '600' },
  chargeStatus: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  chargeAmount: { fontSize: 16, fontWeight: '700' },
  proofCard: { borderRadius: 16, padding: 20, marginTop: 16, borderWidth: 1 },
  proofTitle: { fontSize: 16, fontWeight: '700', marginBottom: 16 },
  inputLabel: { fontSize: 12, fontWeight: '500', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 16 },
  imagePicker: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 12, marginBottom: 20, overflow: 'hidden' },
  imagePickerInner: { padding: 30, alignItems: 'center' },
  imagePickerText: { fontSize: 13, marginTop: 6 },
  proofPreview: { width: '100%', height: 200 },
  submitBtn: { borderRadius: 14, padding: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  razorpayBtn: { borderRadius: 14, padding: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 12 },
  razorpayBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  orDivider: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, gap: 8 },
  orLine: { flex: 1, height: 1 },
  orText: { fontSize: 11, fontWeight: '500' },
  historyCard: { borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1 },
  historyTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  historyAmount: { fontSize: 15, fontWeight: '700' },
  historyPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  historyPillText: { fontSize: 10, fontWeight: '700' },
  historyMeta: { fontSize: 11 },
});