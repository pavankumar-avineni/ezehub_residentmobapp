import { View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity, Linking, Image } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useTheme } from '../theme/ThemeContext';

export default function OffersScreen() {
  const { colors } = useTheme();

  const { data: discounts, isLoading: dLoading, refetch: dRefetch } = useQuery({
    queryKey: ['resident-discounts'],
    queryFn: async () => (await api.get('/resident/discounts')).data.data,
  });

  const { data: promotions, isLoading: pLoading, refetch: pRefetch } = useQuery({
    queryKey: ['resident-promotions'],
    queryFn: async () => (await api.get('/resident/promotions')).data.data,
  });

  const refetch = () => { dRefetch(); pRefetch(); };
  const isLoading = dLoading || pLoading;

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}>

      {/* ═══ DISCOUNTS SECTION ═══ */}
      <View style={styles.sectionHeader}>
        <Ionicons name="pricetag" size={20} color={colors.success} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Discounts</Text>
      </View>

      {(discounts && discounts.length > 0) ? (
        discounts.map((d) => (
          <View key={d.id} style={[styles.discountCard, { backgroundColor: colors.success + '10', borderColor: colors.success + '40' }]}>
            <View style={styles.discountRow}>
              <View style={[styles.discountBadge, { backgroundColor: colors.success }]}>
                <Text style={styles.discountBadgeText}>{d.type === 'FLAT' ? `₹${d.value}` : `${d.value}%`}</Text>
                <Text style={styles.discountBadgeSub}>OFF</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.discountName, { color: colors.text }]}>{d.name}</Text>
                {d.description && <Text style={[styles.discountDesc, { color: colors.textSecondary }]}>{d.description}</Text>}
                <Text style={[styles.discountMeta, { color: colors.textMuted }]}>{d.category} • {d.scope?.replace(/_/g, ' ')}</Text>
              </View>
            </View>
          </View>
        ))
      ) : !dLoading && (
        <View style={[styles.emptyBox, { backgroundColor: colors.cardBg }]}>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>No discounts available right now</Text>
        </View>
      )}

      {/* ═══ PROMOTIONS SECTION ═══ */}
      <View style={[styles.sectionHeader, { marginTop: 24 }]}>
        <Ionicons name="megaphone" size={20} color={colors.primary} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Offers & Partners</Text>
      </View>

      {(promotions && promotions.length > 0) ? (
        promotions.map((p) => (
          <View key={p.id} style={[styles.promoCard, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
            {/* Photos */}
            {p.photos && p.photos.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoScroll}>
                {p.photos.map((url, idx) => (
                  <Image key={idx} source={{ uri: url }} style={styles.promoImage} resizeMode="cover" />
                ))}
              </ScrollView>
            )}

            {/* Content */}
            <View style={styles.promoContent}>
              <View style={styles.promoHeader}>
                <Text style={[styles.promoName, { color: colors.text }]}>{p.businessName}</Text>
                <View style={[styles.categoryBadge, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.categoryText, { color: colors.primary }]}>{p.category}</Text>
                </View>
              </View>

              {p.offerText && (
                <View style={[styles.offerBox, { backgroundColor: colors.success + '10' }]}>
                  <Ionicons name="gift" size={14} color={colors.success} />
                  <Text style={[styles.offerText, { color: colors.success }]}>{p.offerText}</Text>
                </View>
              )}

              {p.description && <Text style={[styles.promoDesc, { color: colors.textSecondary }]}>{p.description}</Text>}

              {p.address && (
                <View style={styles.infoRow}>
                  <Ionicons name="location" size={14} color={colors.textMuted} />
                  <Text style={[styles.infoText, { color: colors.textSecondary }]}>{p.address}</Text>
                </View>
              )}

              {p.contactPhone && (
                <TouchableOpacity style={[styles.callBtn, { backgroundColor: colors.primary }]} onPress={() => Linking.openURL(`tel:${p.contactPhone}`)}>
                  <Ionicons name="call" size={14} color="#fff" />
                  <Text style={styles.callText}>Call {p.contactPhone}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))
      ) : !pLoading && (
        <View style={[styles.emptyBox, { backgroundColor: colors.cardBg }]}>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>No promotions available right now</Text>
        </View>
      )}

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginTop: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },

  // Discounts
  discountCard: { marginHorizontal: 16, marginBottom: 10, borderRadius: 14, padding: 14, borderWidth: 1.5 },
  discountRow: { flexDirection: 'row', alignItems: 'center' },
  discountBadge: { width: 56, height: 56, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  discountBadgeText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  discountBadgeSub: { color: 'rgba(255,255,255,0.8)', fontSize: 9, fontWeight: '600' },
  discountName: { fontSize: 15, fontWeight: '700' },
  discountDesc: { fontSize: 12, marginTop: 2 },
  discountMeta: { fontSize: 10, marginTop: 4, textTransform: 'uppercase' },

  // Promotions
  promoCard: { marginHorizontal: 16, marginBottom: 14, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  photoScroll: { paddingHorizontal: 0 },
  promoImage: { width: 180, height: 120, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  promoContent: { padding: 14 },
  promoHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  promoName: { fontSize: 16, fontWeight: '700', flex: 1 },
  categoryBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  categoryText: { fontSize: 10, fontWeight: '700' },
  offerBox: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: 10, marginBottom: 8 },
  offerText: { fontSize: 13, fontWeight: '600', flex: 1 },
  promoDesc: { fontSize: 12, marginBottom: 8, lineHeight: 18 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  infoText: { fontSize: 12 },
  callBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10, borderRadius: 10, marginTop: 4 },
  callText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  // Empty
  emptyBox: { marginHorizontal: 16, padding: 20, borderRadius: 12, alignItems: 'center' },
  emptyText: { fontSize: 13 },
});
