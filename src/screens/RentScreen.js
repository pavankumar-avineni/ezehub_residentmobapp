import { View, Text, FlatList, StyleSheet, RefreshControl, TouchableOpacity } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Icon from '../components/Icon';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api from '../services/api';
import { useTheme } from '../theme/ThemeContext';

export default function RentScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['resident-rent'],
    queryFn: async () => {
      console.log('💰 [RENT] Fetching rent charges...');
      const res = (await api.get('/resident/rent')).data.data;
      console.log('💰 [RENT] Got', res?.length || 0, 'charges');
      return res;
    },
    
  });

  const items = data || [];
  const totalDue = items
    .filter(r => ['PENDING', 'OVERDUE', 'PARTIAL'].includes(r.status))
    .reduce((sum, r) => sum + Number(r.totalAmount || 0) - Number(r.paidAmount || 0), 0);

  const getStatusColor = (status) => {
    if (status === 'PAID') return colors.success;
    if (status === 'OVERDUE') return colors.error;
    if (status === 'PENDING') return colors.warning;
    if (status === 'PARTIAL') return '#ea580c';
    if (status === 'CANCELLED') return colors.textMuted;
    return colors.textSecondary;
  };

  const renderCharge = ({ item }) => {
    const remaining = Number(item.totalAmount || 0) - Number(item.paidAmount || 0);
    const chargePayments = item.payments || [];

    return (
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={[styles.period, { color: colors.text }]}>{getMonthName(item.month)} {item.year}</Text>
            {item.dueDate && <Text style={[styles.due, { color: colors.textMuted }]}>Due: {new Date(item.dueDate).toLocaleDateString('en-IN')}</Text>}
          </View>
          <View style={[styles.badge, { backgroundColor: getStatusColor(item.status) + '15' }]}>
            <Text style={[styles.badgeText, { color: getStatusColor(item.status) }]}>{item.status}</Text>
          </View>
        </View>

        <View style={[styles.amountSection, { borderTopColor: colors.divider }]}>
          <View style={styles.amountRow}>
            <Text style={[styles.amountLabel, { color: colors.textSecondary }]}>Total</Text>
            <Text style={[styles.amountValue, { color: colors.text }]}>₹{Number(item.totalAmount || 0).toLocaleString('en-IN')}</Text>
          </View>
          <View style={styles.amountRow}>
            <Text style={[styles.amountLabel, { color: colors.textSecondary }]}>Paid</Text>
            <Text style={[styles.amountValue, { color: colors.success }]}>₹{Number(item.paidAmount || 0).toLocaleString('en-IN')}</Text>
          </View>
          {remaining > 0 && (
            <View style={styles.amountRow}>
              <Text style={[styles.amountLabel, { color: colors.primary, fontWeight: '600' }]}>Remaining</Text>
              <Text style={[styles.amountValue, { color: colors.primary, fontWeight: '700' }]}>₹{remaining.toLocaleString('en-IN')}</Text>
            </View>
          )}
        </View>

        {chargePayments.length > 0 && (
          <View style={[styles.paymentsSection, { borderTopColor: colors.divider }]}>
            <Text style={[styles.paymentsLabel, { color: colors.textMuted }]}>Payments</Text>
            {chargePayments.map((p) => (
              <View key={p.id} style={styles.paymentItem}>
                <Icon name={p.status === 'PAID' ? 'checkmark-circle' : 'time-outline'} size={14} color={p.status === 'PAID' ? colors.success : colors.warning} />
                <Text style={[styles.paymentAmount, { color: colors.text }]}>₹{Number(p.amount).toLocaleString('en-IN')}</Text>
                <Text style={[styles.paymentMethod, { color: colors.textMuted }]}>{p.method}</Text>
              </View>
            ))}
          </View>
        )}

        {item.status !== 'PAID' && item.status !== 'CANCELLED' && (
          <TouchableOpacity style={[styles.payBtn, { backgroundColor: colors.primary }]} onPress={() => navigation.navigate('Pay')}>
            <Icon name="flash-outline" size={16} color={colors.textOnPrimary} />
            <Text style={[styles.payBtnText, { color: colors.textOnPrimary }]}>Pay Now</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Summary Header */}
      <View style={[styles.summaryWrap, { paddingTop: insets.top + 16 }]}>
        <View style={[styles.summary, { backgroundColor: colors.primary }]}>
          <Text style={[styles.summaryLabel, { color: colors.textOnPrimary + 'AA' }]}>Total Due</Text>
          <Text style={[styles.summaryValue, { color: colors.textOnPrimary }]}>₹{totalDue.toLocaleString('en-IN')}</Text>
          {totalDue > 0 && (
            <TouchableOpacity style={[styles.payAllBtn, { backgroundColor: colors.textOnPrimary }]} onPress={() => navigation.navigate('Pay')}>
              <Text style={[styles.payAllText, { color: colors.primary }]}>Pay Now</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}
        contentContainerStyle={{ padding: 16 }}
        showsVerticalScrollIndicator={false}
        renderItem={renderCharge}
        ListEmptyComponent={!isLoading && (
          <View style={{ alignItems: 'center', marginTop: 60 }}>
            <Icon name="checkmark-circle-outline" size={48} color={colors.success} />
            <Text style={[styles.empty, { color: colors.textMuted }]}>No rent charges</Text>
          </View>
        )}
      />
    </View>
  );
}

function getMonthName(month) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[(month || 1) - 1];
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  summaryWrap: { paddingHorizontal: 16 },
  summary: { borderRadius: 20, padding: 24, alignItems: 'center', marginBottom: 4 },
  summaryLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  summaryValue: { fontSize: 36, fontWeight: '800', marginTop: 4 },
  payAllBtn: { borderRadius: 20, paddingHorizontal: 24, paddingVertical: 10, marginTop: 14 },
  payAllText: { fontSize: 14, fontWeight: '700' },
  card: { borderRadius: 16, padding: 18, marginBottom: 12, borderWidth: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  period: { fontSize: 16, fontWeight: '700' },
  due: { fontSize: 11, marginTop: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  amountSection: { borderTopWidth: 0.5, paddingTop: 14 },
  amountRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  amountLabel: { fontSize: 13 },
  amountValue: { fontSize: 13, fontWeight: '600' },
  paymentsSection: { borderTopWidth: 0.5, paddingTop: 12, marginTop: 10 },
  paymentsLabel: { fontSize: 10, fontWeight: '600', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 },
  paymentItem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  paymentAmount: { fontSize: 13, fontWeight: '600' },
  paymentMethod: { fontSize: 11 },
  payBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 12, padding: 14, marginTop: 14, gap: 8 },
  payBtnText: { fontSize: 14, fontWeight: '700' },
  empty: { textAlign: 'center', marginTop: 12, fontSize: 14 },
});
