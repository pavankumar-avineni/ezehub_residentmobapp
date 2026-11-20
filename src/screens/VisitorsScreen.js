import { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, RefreshControl, Alert } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Icon from '../components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api from '../services/api';
import { useTheme } from '../theme/ThemeContext';

export default function VisitorsScreen() {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['resident-visitors'],
    queryFn: async () => (await api.get('/resident/visitors')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/resident/visitors', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resident-visitors'] });
      setShowForm(false); setName(''); setPhone(''); setPurpose('');
      Alert.alert('Done', 'Visitor pre-registered!');
    },
    onError: (err) => Alert.alert('Error', err.response?.data?.message || 'Failed'),
  });

  const visitors = data || [];

  const getStatusColor = (s) => {
    if (s === 'CHECKED_IN') return colors.success;
    if (s === 'CHECKED_OUT') return colors.textMuted;
    if (s === 'VERIFIED') return colors.primary;
    return colors.warning;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
      <Text style={[styles.title, { color: colors.text }]}>Visitors</Text>

      {showForm ? (
        <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]} placeholder="Visitor's Name" value={name} onChangeText={setName} placeholderTextColor={colors.textMuted} />
          <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]} placeholder="Phone (10 digits)" value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" placeholderTextColor={colors.textMuted} maxLength={10} />
          <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]} placeholder="Purpose of visit" value={purpose} onChangeText={setPurpose} placeholderTextColor={colors.textMuted} />
          <View style={styles.formRow}>
            <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: colors.divider }]} onPress={() => setShowForm(false)}>
              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.primary }]} onPress={() => {
              if (!name || name.length < 2 || !phone || phone.length < 10 || !purpose) { Alert.alert('Error', 'Fill all fields'); return; }
              createMutation.mutate({ name, phone, purpose });
            }}>
              <Text style={[styles.submitText, { color: colors.textOnPrimary }]}>{createMutation.isPending ? 'Adding...' : 'Register'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity style={[styles.addBtn, { borderColor: colors.primary + '60' }]} onPress={() => setShowForm(true)}>
          <Icon name="person-add-outline" size={18} color={colors.primary} />
          <Text style={[styles.addText, { color: colors.primary }]}>Pre-register Visitor</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={visitors}
        keyExtractor={(i) => i.id}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <View style={styles.cardRow}>
              <Text style={[styles.cardName, { color: colors.text }]}>{item.name}</Text>
              <View style={[styles.statusPill, { backgroundColor: getStatusColor(item.status) + '15' }]}>
                <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>{item.status?.replace(/_/g, ' ')}</Text>
              </View>
            </View>
            <Text style={[styles.cardMeta, { color: colors.textMuted }]}>{item.phone} • {item.purpose}</Text>
            {item.checkInAt && <Text style={[styles.cardTime, { color: colors.textMuted }]}>In: {new Date(item.checkInAt).toLocaleString('en-IN')}</Text>}
          </View>
        )}
        ListEmptyComponent={!isLoading && <Text style={[styles.empty, { color: colors.textMuted }]}>No visitors</Text>}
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
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 14, marginBottom: 12 },
  formRow: { flexDirection: 'row', gap: 12 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  cancelText: { fontWeight: '600' },
  submitBtn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  submitText: { fontWeight: '700' },
  card: { borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardName: { fontSize: 14, fontWeight: '600' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '700' },
  cardMeta: { fontSize: 11 },
  cardTime: { fontSize: 10, marginTop: 4 },
  empty: { textAlign: 'center', marginTop: 50, fontSize: 14 },
});
