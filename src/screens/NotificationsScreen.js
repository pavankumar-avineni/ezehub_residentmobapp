import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Icon from '../components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api from '../services/api';
import { useTheme } from '../theme/ThemeContext';

export default function NotificationsScreen() {
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['resident-notifications'],
    queryFn: async () => (await api.get('/resident/notifications')).data.data,
  });

  const readMutation = useMutation({
    mutationFn: (id) => api.put(`/resident/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['resident-notifications'] }),
  });

  const items = data || [];
  const unread = items.filter(n => n.status !== 'READ').length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.text }]}>Notifications</Text>
        {unread > 0 && (
          <View style={[styles.badge, { backgroundColor: colors.primary }]}>
            <Text style={[styles.badgeText, { color: colors.textOnPrimary }]}>{unread}</Text>
          </View>
        )}
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }, item.status !== 'READ' && { borderLeftWidth: 3, borderLeftColor: colors.primary }]}
            onPress={() => item.status !== 'READ' && readMutation.mutate(item.id)}
            activeOpacity={0.7}
          >
            <View style={styles.row}>
              {item.status !== 'READ' && <View style={[styles.dot, { backgroundColor: colors.primary }]} />}
              <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>{item.title}</Text>
            </View>
            <Text style={[styles.cardMessage, { color: colors.textSecondary }]} numberOfLines={2}>{item.message}</Text>
            <Text style={[styles.cardTime, { color: colors.textMuted }]}>{new Date(item.createdAt).toLocaleDateString('en-IN')}</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={!isLoading && <Text style={[styles.empty, { color: colors.textMuted }]}>No notifications</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16, gap: 10 },
  title: { fontSize: 24, fontWeight: '800' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, minWidth: 24, alignItems: 'center' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  card: { borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cardTitle: { fontSize: 14, fontWeight: '600', flex: 1 },
  cardMessage: { fontSize: 12, lineHeight: 18 },
  cardTime: { fontSize: 10, marginTop: 8 },
  empty: { textAlign: 'center', marginTop: 50, fontSize: 14 },
});
