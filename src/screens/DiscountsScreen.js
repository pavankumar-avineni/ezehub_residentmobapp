import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useTheme } from '../theme/ThemeContext';

export default function DiscountsScreen() {
  const { colors } = useTheme();

  const { data: discounts, isLoading, refetch } = useQuery({
    queryKey: ['resident-discounts'],
    queryFn: async () => (await api.get('/resident/discounts')).data.data,
  });

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}>
      <View style={[styles.header, { backgroundColor: colors.success }]}>
        <Ionicons name="pricetag" size={24} color="#fff" />
        <Text style={styles.headerTitle}>Your Discounts</Text>
        <Text style={styles.headerSub}>Active discounts on your rent</Text>
      </View>

      {(discounts && discounts.length > 0) ? (
        discounts.map((d) => (
          <View key={d.id} style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.success + '40' }]}>
            <View style={styles.cardRow}>
              <View style={[styles.badge, { backgroundColor: colors.success }]}>
                <Text style={styles.badgeValue}>{d.type === 'FLAT' ? `₹${d.value}` : `${d.value}%`}</Text>
                <Text style={styles.badgeSub}>OFF</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={[styles.cardName, { color: colors.text }]}>{d.name}</Text>
                {d.description && <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>{d.description}</Text>}
                <View style={styles.metaRow}>
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>{d.category}</Text>
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>•</Text>
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>{d.scope?.replace(/_/g, ' ')}</Text>
                </View>
              </View>
            </View>
          </View>
        ))
      ) : !isLoading && (
        <View style={styles.emptyState}>
          <Ionicons name="pricetag-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>No discounts available</Text>
          <Text style={[styles.emptySub, { color: colors.textMuted }]}>Check back later for offers from your PG</Text>
        </View>
      )}

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { margin: 16, borderRadius: 16, padding: 20, alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '700', marginTop: 8 },
  headerSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },
  card: { marginHorizontal: 16, marginBottom: 12, borderRadius: 14, padding: 16, borderWidth: 1.5, borderLeftWidth: 4 },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  badge: { width: 60, height: 60, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  badgeValue: { color: '#fff', fontSize: 15, fontWeight: '800' },
  badgeSub: { color: 'rgba(255,255,255,0.8)', fontSize: 9, fontWeight: '600' },
  cardName: { fontSize: 16, fontWeight: '700' },
  cardDesc: { fontSize: 12, marginTop: 3, lineHeight: 18 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  metaText: { fontSize: 10, textTransform: 'uppercase', fontWeight: '500' },
  emptyState: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 16, fontWeight: '600', marginTop: 12 },
  emptySub: { fontSize: 13, marginTop: 4 },
});
