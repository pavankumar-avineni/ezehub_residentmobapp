import { View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity, Linking, Image } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useTheme } from '../theme/ThemeContext';

export default function PromotionsScreen() {
  const { colors } = useTheme();

  const { data: promotions, isLoading, refetch } = useQuery({
    queryKey: ['resident-promotions'],
    queryFn: async () => (await api.get('/resident/promotions')).data.data,
  });

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}>
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <Ionicons name="megaphone" size={24} color="#fff" />
        <Text style={styles.headerTitle}>Partner Offers</Text>
        <Text style={styles.headerSub}>Exclusive deals from our partners</Text>
      </View>

      {(promotions && promotions.length > 0) ? (
        promotions.map((p) => (
          <View key={p.id} style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
            {/* Photos */}
            {p.photos && p.photos.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoRow}>
                {p.photos.map((url, idx) => (
                  <Image key={idx} source={{ uri: url }} style={styles.photo} resizeMode="cover" />
                ))}
              </ScrollView>
            )}

            {/* Content */}
            <View style={styles.content}>
              <View style={styles.titleRow}>
                <Text style={[styles.bizName, { color: colors.text }]}>{p.businessName}</Text>
                <View style={[styles.catBadge, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.catText, { color: colors.primary }]}>{p.category}</Text>
                </View>
              </View>

              {p.offerText && (
                <View style={[styles.offerBox, { backgroundColor: colors.success + '10', borderColor: colors.success + '30' }]}>
                  <Ionicons name="gift" size={16} color={colors.success} />
                  <Text style={[styles.offerText, { color: colors.success }]}>{p.offerText}</Text>
                </View>
              )}

              {p.description && <Text style={[styles.desc, { color: colors.textSecondary }]}>{p.description}</Text>}

              {p.address && (
                <View style={styles.infoRow}>
                  <Ionicons name="location-outline" size={14} color={colors.textMuted} />
                  <Text style={[styles.infoText, { color: colors.textSecondary }]}>{p.address}</Text>
                </View>
              )}

              {p.contactPhone && (
                <TouchableOpacity style={[styles.callBtn, { backgroundColor: colors.primary }]} onPress={() => Linking.openURL(`tel:${p.contactPhone}`)}>
                  <Ionicons name="call" size={16} color="#fff" />
                  <Text style={styles.callText}>Call {p.contactPhone}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))
      ) : !isLoading && (
        <View style={styles.emptyState}>
          <Ionicons name="megaphone-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>No promotions yet</Text>
          <Text style={[styles.emptySub, { color: colors.textMuted }]}>Your PG will add partner offers here</Text>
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
  card: { marginHorizontal: 16, marginBottom: 14, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  photoRow: { borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  photo: { width: 200, height: 140 },
  content: { padding: 14 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  bizName: { fontSize: 17, fontWeight: '700', flex: 1 },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginLeft: 8 },
  catText: { fontSize: 10, fontWeight: '700' },
  offerBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 10 },
  offerText: { fontSize: 14, fontWeight: '600', flex: 1 },
  desc: { fontSize: 13, marginBottom: 10, lineHeight: 20 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  infoText: { fontSize: 12 },
  callBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 10 },
  callText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 16, fontWeight: '600', marginTop: 12 },
  emptySub: { fontSize: 13, marginTop: 4 },
});
