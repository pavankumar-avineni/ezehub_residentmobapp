import { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, RefreshControl, Alert } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Icon from '../components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api from '../services/api';
import { useTheme } from '../theme/ThemeContext';

export default function ComplaintsScreen() {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['resident-complaints'],
    queryFn: async () => {
      console.log('💬 [COMPLAINTS] Fetching complaints...');
      const res = (await api.get('/resident/complaints')).data.data;
      console.log('💬 [COMPLAINTS] Got', res?.length || 0, 'complaints');
      return res;
    },
    
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/resident/complaints', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resident-complaints'] });
      setShowForm(false); setTitle(''); setDescription('');
      Alert.alert('Done', 'Complaint submitted');
    },
    onError: (err) => Alert.alert('Error', err.response?.data?.message || 'Failed'),
  });

  const items = data || [];

  const getStatusColor = (s) => {
    if (['RESOLVED', 'CLOSED'].includes(s)) return colors.success;
    if (s === 'IN_PROGRESS') return colors.warning;
    if (s === 'OPEN') return colors.primary;
    return colors.textMuted;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
      <Text style={[styles.title, { color: colors.text }]}>Complaints</Text>

      {showForm ? (
        <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]} placeholder="Issue title" value={title} onChangeText={setTitle} placeholderTextColor={colors.textMuted} />
          <TextInput style={[styles.input, styles.inputMulti, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]} placeholder="Describe in detail..." value={description} onChangeText={setDescription} multiline placeholderTextColor={colors.textMuted} />
          <View style={styles.formRow}>
            <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: colors.divider }]} onPress={() => setShowForm(false)}>
              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.primary }]} onPress={() => {
              if (title.length < 3 || description.length < 10) { Alert.alert('Error', 'Fill all fields properly'); return; }
              createMutation.mutate({ title, description, category: 'OTHER', priority: 'MEDIUM' });
            }}>
              <Text style={[styles.submitText, { color: colors.textOnPrimary }]}>{createMutation.isPending ? 'Sending...' : 'Submit'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity style={[styles.addBtn, { borderColor: colors.primary + '60' }]} onPress={() => setShowForm(true)}>
          <Icon name="add" size={20} color={colors.primary} />
          <Text style={[styles.addText, { color: colors.primary }]}>Raise Complaint</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <View style={styles.cardRow}>
              <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>{item.title}</Text>
              <View style={[styles.statusPill, { backgroundColor: getStatusColor(item.status) + '15' }]}>
                <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>{item.status?.replace(/_/g, ' ')}</Text>
              </View>
            </View>
            <Text style={[styles.cardMeta, { color: colors.textMuted }]}>{item.category} • {new Date(item.createdAt).toLocaleDateString('en-IN')}</Text>
          </View>
        )}
        ListEmptyComponent={!isLoading && <Text style={[styles.empty, { color: colors.textMuted }]}>No complaints yet</Text>}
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
  inputMulti: { height: 90, textAlignVertical: 'top' },
  formRow: { flexDirection: 'row', gap: 12 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  cancelText: { fontWeight: '600' },
  submitBtn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
  submitText: { fontWeight: '700' },
  card: { borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardTitle: { fontSize: 14, fontWeight: '600', flex: 1, marginRight: 8 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '700' },
  cardMeta: { fontSize: 11 },
  empty: { textAlign: 'center', marginTop: 50, fontSize: 14 },
});
