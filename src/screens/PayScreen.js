import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Image, Alert, ActivityIndicator } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Icon from '../components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import RazorpayCheckout from 'react-native-razorpay';
import api from '../services/api';
import { useTheme } from '../theme/ThemeContext';

export default function PayScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [selectedCharge, setSelectedCharge] = useState(null);
  const [transactionId, setTransactionId] = useState('');
  const [proofImage, setProofImage] = useState(null);
  const [payOnlineLoading, setPayOnlineLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const queryClient = useQueryClient();

  const { data: paymentConfig } = useQuery({
    queryKey: ['payment-config'],
    queryFn: async () => {
      console.log('💳 [PAY] Fetching payment config...');
      const res = (await api.get('/resident/rent/payment-config')).data.data;
      console.log('💳 [PAY] Config:', res?.upiId || 'no UPI', res?.qrUrl ? 'has QR' : 'no QR');
      return res;
    },
  });

  const { data: charges } = useQuery({
    queryKey: ['resident-rent'],
    queryFn: async () => {
      console.log('💳 [PAY] Fetching charges...');
      const res = (await api.get('/resident/rent')).data.data;
      console.log('💳 [PAY] Got', res?.length || 0, 'charges');
      return res;
    },
  });

  const pendingCharges = (charges || []).filter((c) => c.status === 'PENDING' || c.status === 'PARTIAL' || c.status === 'OVERDUE');

  const payMutation = useMutation({
    mutationFn: async ({ chargeId, transactionId, amount, proofUri }) => {
      console.log('💳 [PAY] Submitting payment proof for charge:', chargeId, 'TxnID:', transactionId);
      const formData = new FormData();
      formData.append('transactionId', transactionId);
      formData.append('paymentMethod', 'UPI');
      if (amount) formData.append('amount', amount);
      if (proofUri) {
        const filename = proofUri.split('/').pop();
        const ext = filename.split('.').pop() || 'jpg';
        formData.append('proof', { uri: proofUri, name: filename, type: `image/${ext}` });
      }
      return api.post(`/resident/rent/${chargeId}/pay`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resident-rent'] });
      Alert.alert('Success', 'Payment proof submitted. Your PG admin will confirm it shortly.');
      setSelectedCharge(null);
      setTransactionId('');
      setProofImage(null);
      setAmount('');
    },
    onError: (err) => {
      Alert.alert('Error', err.response?.data?.message || 'Failed to submit payment');
    },
  });

  const handlePayOnline = async () => {
    if (!selectedCharge) return;
    setPayOnlineLoading(true);
    try {
      console.log('💳 [PAY ONLINE] Creating order for charge:', selectedCharge.id);
      const { data: orderData } = await api.post('/payment/rent/create-order', { chargeId: selectedCharge.id });
      const order = orderData.data;
      console.log('💳 [PAY ONLINE] Order created:', order.orderId, 'Amount:', order.amount);

      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Rent Payment',
        description: `Rent for ${selectedCharge.month}/${selectedCharge.year}`,
        order_id: order.orderId,
        prefill: {},
        theme: { color: '#2563eb' },
      };

      const response = await RazorpayCheckout.open(options);
      console.log('💳 [PAY ONLINE] Payment success:', response.razorpay_payment_id);

      // Verify on backend
      await api.post('/payment/rent/verify', {
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature,
        chargeId: selectedCharge.id,
      });

      queryClient.invalidateQueries({ queryKey: ['resident-rent'] });
      Alert.alert('Payment Successful! ✅', 'Your rent has been paid. No need for manual proof.');
      setSelectedCharge(null);
    } catch (err) {
      console.log('💳 [PAY ONLINE] Error:', err?.description || err?.response?.data?.message || err?.message);
      if (err?.description) {
        Alert.alert('Payment Cancelled', err.description);
      } else {
        Alert.alert('Error', err?.response?.data?.message || 'Payment failed. Try again or use manual proof.');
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
      setProofImage(result.assets[0].uri);
    }
  };

  const handleSubmit = () => {
    if (!selectedCharge) return Alert.alert('Error', 'Select a rent charge to pay');
    if (!transactionId.trim()) return Alert.alert('Error', 'Enter your Transaction ID / UTR number');
    payMutation.mutate({
      chargeId: selectedCharge.id,
      transactionId: transactionId.trim(),
      amount: amount || null,
      proofUri: proofImage,
    });
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.screenTitle, { color: colors.text }]}>Pay Rent</Text>

      {/* Payment Config Card */}
      <View style={[styles.payCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <Text style={[styles.payTitle, { color: colors.text }]}>Pay to: {paymentConfig?.tenantName || 'Your PG'}</Text>

        {paymentConfig?.qrUrl ? (
          <View style={styles.qrWrap}>
            <Image source={{ uri: paymentConfig.qrUrl }} style={styles.qrImage} resizeMode="contain" />
            <Text style={[styles.scanLabel, { color: colors.textSecondary }]}>Scan to Pay</Text>
          </View>
        ) : (
          <View style={[styles.qrWrap, styles.qrPlaceholder, { borderColor: colors.divider }]}>
            <Icon name="qr-code-outline" size={56} color={colors.textMuted} />
            <Text style={[styles.qrPlaceholderText, { color: colors.textMuted }]}>QR not configured</Text>
          </View>
        )}

        {paymentConfig?.upiId ? (
          <View style={[styles.upiBox, { backgroundColor: colors.primaryLight, borderColor: colors.primary + '40' }]}>
            <Text style={[styles.upiLabel, { color: colors.textSecondary }]}>UPI ID</Text>
            <Text style={[styles.upiId, { color: colors.primary }]}>{paymentConfig.upiId}</Text>
          </View>
        ) : null}

        {paymentConfig?.bankName ? (
          <View style={[styles.bankBox, { backgroundColor: colors.background }]}>
            <Text style={[styles.bankTitle, { color: colors.success }]}>Bank Transfer</Text>
            <BankRow label="Bank" value={paymentConfig.bankName} colors={colors} />
            <BankRow label="A/C No" value={paymentConfig.accountNumber} colors={colors} />
            <BankRow label="IFSC" value={paymentConfig.ifscCode} colors={colors} />
            <BankRow label="Name" value={paymentConfig.accountHolder} colors={colors} />
          </View>
        ) : null}

        {paymentConfig?.instructions ? (
          <View style={[styles.instructionBox, { backgroundColor: colors.primaryLight }]}>
            <Icon name="information-circle-outline" size={16} color={colors.primary} />
            <Text style={[styles.instructionText, { color: colors.primary }]}>{paymentConfig.instructions}</Text>
          </View>
        ) : null}
      </View>

      {/* Select Charge */}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Select Rent to Pay</Text>

      {pendingCharges.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <Icon name="checkmark-circle-outline" size={40} color={colors.success} />
          <Text style={[styles.emptyText, { color: colors.success }]}>All rent is paid!</Text>
        </View>
      ) : (
        pendingCharges.map((charge) => {
          const remaining = Number(charge.totalAmount) - Number(charge.paidAmount);
          const isSelected = selectedCharge?.id === charge.id;
          return (
            <TouchableOpacity
              key={charge.id}
              style={[styles.chargeOption, { backgroundColor: colors.surface, borderColor: isSelected ? colors.primary : colors.cardBorder }]}
              onPress={() => { setSelectedCharge(charge); setAmount(String(remaining)); }}
            >
              <View style={styles.chargeRow}>
                <Icon name={isSelected ? 'radio-button-on' : 'radio-button-off'} size={20} color={isSelected ? colors.primary : colors.textMuted} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.chargePeriod, { color: colors.text }]}>
                    {getMonthName(charge.month)} {charge.year}
                  </Text>
                  <Text style={[styles.chargeStatus, { color: charge.status === 'OVERDUE' ? colors.error : colors.warning }]}>
                    {charge.status}
                  </Text>
                </View>
                <Text style={[styles.chargeAmount, { color: colors.text }]}>₹{remaining.toLocaleString('en-IN')}</Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}

      {/* Proof Submission Form */}
      {selectedCharge && (
        <View style={[styles.proofCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          {/* Pay Online Button */}
          <TouchableOpacity
            style={[styles.razorpayBtn, { backgroundColor: '#2563eb' }]}
            onPress={handlePayOnline}
            disabled={payOnlineLoading}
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
            <Text style={[styles.orText, { color: colors.textMuted }]}>OR submit proof manually</Text>
            <View style={[styles.orLine, { backgroundColor: colors.divider }]} />
          </View>

          <Text style={[styles.proofTitle, { color: colors.text }]}>Submit Payment Proof</Text>

          <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Transaction ID / UTR *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
            placeholder="Enter UPI Transaction ID"
            placeholderTextColor={colors.textMuted}
            value={transactionId}
            onChangeText={setTransactionId}
          />

          <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Amount Paid</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
            placeholder="Amount"
            placeholderTextColor={colors.textMuted}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />

          <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Payment Screenshot (optional)</Text>
          <TouchableOpacity style={[styles.imagePicker, { borderColor: colors.inputBorder }]} onPress={pickImage}>
            {proofImage ? (
              <Image source={{ uri: proofImage }} style={styles.proofPreview} />
            ) : (
              <View style={styles.imagePickerInner}>
                <Icon name="camera-outline" size={28} color={colors.textMuted} />
                <Text style={[styles.imagePickerText, { color: colors.textMuted }]}>Tap to add screenshot</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: colors.primary, opacity: payMutation.isPending ? 0.6 : 1 }]}
            onPress={handleSubmit}
            disabled={payMutation.isPending}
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

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function BankRow({ label, value, colors }) {
  return (
    <View style={styles.bankRow}>
      <Text style={[styles.bankLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.bankValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

function getMonthName(month) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[(month || 1) - 1];
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenTitle: { fontSize: 22, fontWeight: '800', marginBottom: 16, paddingHorizontal: 4 },
  payCard: { borderRadius: 16, padding: 20, marginBottom: 20, borderWidth: 1 },
  payTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center', marginBottom: 16 },
  qrWrap: { alignItems: 'center', marginBottom: 16 },
  qrImage: { width: 200, height: 200, borderRadius: 12 },
  scanLabel: { fontSize: 12, marginTop: 8, fontWeight: '500' },
  qrPlaceholder: { padding: 30, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed' },
  qrPlaceholderText: { marginTop: 8, fontSize: 13 },
  upiBox: { borderRadius: 12, padding: 14, alignItems: 'center', marginBottom: 12, borderWidth: 1 },
  upiLabel: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  upiId: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  bankBox: { borderRadius: 12, padding: 14, marginBottom: 12 },
  bankTitle: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  bankRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  bankLabel: { fontSize: 12 },
  bankValue: { fontSize: 12, fontWeight: '600' },
  instructionBox: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: 10, padding: 12, gap: 8 },
  instructionText: { flex: 1, fontSize: 12, lineHeight: 18 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12, paddingHorizontal: 4 },
  emptyBox: { alignItems: 'center', padding: 30, borderRadius: 16, borderWidth: 1 },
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
});
