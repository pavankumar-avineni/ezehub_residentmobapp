import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../stores/authStore';
import { useTheme } from '../theme/ThemeContext';
import api from '../services/api';

export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('phone');
  const [loading, setLoading] = useState(false);
  const setAuth = useAuthStore((s) => s.setAuth);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const handleSendOtp = async () => {
    if (!phone || phone.length < 10) {
      Alert.alert('Error', 'Enter a valid 10-digit phone number');
      return;
    }
    setLoading(true);
    try {
      console.log('📱 [LOGIN] Sending OTP request for:', phone);
      await api.post('/auth/resident/send-otp', { phone });
      console.log('📱 [LOGIN] OTP generated — sent to tenant app');
      setStep('otp');
      Alert.alert('OTP Sent', 'Ask your PG admin for the login OTP. They can see it in their app.');
    } catch (err) {
      console.log('📱 [LOGIN] Send OTP error:', err.response?.data?.message || err.message);
      Alert.alert('Error', err.response?.data?.message || 'Failed to send OTP. Make sure you are a registered resident.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length !== 6) {
      Alert.alert('Error', 'Enter the 6-digit OTP');
      return;
    }
    setLoading(true);
    try {
      console.log('📱 [LOGIN] Verifying OTP...');
      const { data } = await api.post('/auth/resident/verify-otp', { phone, otp });
      console.log('📱 [LOGIN] Login success! User:', data.data.user?.firstName);
      setAuth({
        user: data.data.user,
        resident: data.data.user,
        accessToken: data.data.accessToken,
        refreshToken: data.data.refreshToken,
      });
    } catch (err) {
      console.log('📱 [LOGIN] Verify error:', err.response?.data?.message || err.message);
      Alert.alert('Error', err.response?.data?.message || 'Invalid or expired OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top, minHeight: height }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={[styles.logo, { backgroundColor: colors.primary }]}>
          <Text style={styles.logoText}>EZ</Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>EzeHub</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Resident Portal</Text>
      </View>

      <View style={[styles.form, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        {step === 'phone' ? (
          <>
            <Text style={[styles.formTitle, { color: colors.text }]}>Welcome Home</Text>
            <Text style={[styles.formDesc, { color: colors.textSecondary }]}>Enter your registered phone to login</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
              placeholder="Phone Number (10 digits)"
              value={phone}
              onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
              keyboardType="phone-pad"
              placeholderTextColor={colors.textMuted}
              maxLength={10}
            />
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary }, loading && styles.buttonDisabled]}
              onPress={handleSendOtp}
              disabled={loading}
            >
              <Text style={styles.buttonText}>{loading ? 'Requesting OTP...' : 'Get OTP'}</Text>
            </TouchableOpacity>
            <Text style={[styles.hint, { color: colors.textMuted }]}>OTP will be sent to your PG admin's app</Text>
          </>
        ) : (
          <>
            <Text style={[styles.formTitle, { color: colors.text }]}>Enter OTP</Text>
            <Text style={[styles.formDesc, { color: colors.textSecondary }]}>Ask your PG admin for the 6-digit code</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
              placeholder="6-digit OTP"
              value={otp}
              onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              placeholderTextColor={colors.textMuted}
              maxLength={6}
              autoFocus
            />
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary }, loading && styles.buttonDisabled]}
              onPress={handleVerifyOtp}
              disabled={loading}
            >
              <Text style={styles.buttonText}>{loading ? 'Verifying...' : 'Verify & Login'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.backBtn} onPress={() => { setStep('phone'); setOtp(''); }}>
              <Text style={[styles.backText, { color: colors.primary }]}>← Change Number</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  header: { alignItems: 'center', marginBottom: 36 },
  logo: { width: 80, height: 80, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  logoText: { color: '#fff', fontSize: 30, fontWeight: '800' },
  title: { fontSize: 30, fontWeight: '800' },
  subtitle: { fontSize: 14, marginTop: 4 },
  form: { borderRadius: 20, padding: 24, borderWidth: 1 },
  formTitle: { fontSize: 22, fontWeight: '700', marginBottom: 6 },
  formDesc: { fontSize: 14, marginBottom: 24 },
  input: { borderWidth: 1, borderRadius: 14, padding: 16, fontSize: 16, marginBottom: 16, letterSpacing: 1 },
  button: { borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  backBtn: { marginTop: 18, alignItems: 'center' },
  backText: { fontSize: 14, fontWeight: '500' },
  hint: { textAlign: 'center', fontSize: 12, marginTop: 12 },
});
