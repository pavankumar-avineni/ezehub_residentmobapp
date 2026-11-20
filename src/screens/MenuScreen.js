import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useTheme } from '../theme/ThemeContext';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MEAL_ICONS = { BREAKFAST: 'sunny', LUNCH: 'restaurant', SNACKS: 'cafe', DINNER: 'moon' };

export default function MenuScreen() {
  const { colors } = useTheme();
  const today = new Date().getDay();

  const { data: menu, isLoading, refetch } = useQuery({
    queryKey: ['resident-menu'],
    queryFn: async () => {
      console.log('🍽️ [MENU] Fetching weekly menu...');
      const res = (await api.get('/resident/menu')).data.data;
      return res;
    },
  });

  const { data: todayMenu } = useQuery({
    queryKey: ['resident-menu-today'],
    queryFn: async () => (await api.get('/resident/menu/today')).data.data,
  });

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}>
      {/* Today's Menu Highlight */}
      {todayMenu && todayMenu.length > 0 && (
        <View style={[styles.todayCard, { backgroundColor: colors.primary }]}>
          <Text style={styles.todayTitle}>Today's Menu</Text>
          {todayMenu.map((meal, idx) => (
            <View key={idx} style={styles.todayMeal}>
              <Ionicons name={MEAL_ICONS[meal.mealType] || 'restaurant'} size={14} color="rgba(255,255,255,0.8)" />
              <Text style={styles.todayMealType}>{meal.mealType}</Text>
              <Text style={styles.todayItems}>{(meal.items || []).join(', ')}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Full Week */}
      <Text style={[styles.weekTitle, { color: colors.text }]}>Full Week Menu</Text>
      {menu && DAYS.map((day, dayIdx) => {
        const dayMenu = menu[day] || [];
        if (dayMenu.length === 0) return null;
        return (
          <View key={day} style={[styles.dayCard, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder, borderLeftColor: dayIdx === today ? colors.primary : colors.cardBorder, borderLeftWidth: dayIdx === today ? 3 : 1 }]}>
            <Text style={[styles.dayTitle, { color: colors.text }]}>{day} {dayIdx === today && <Text style={{ color: colors.primary }}>(Today)</Text>}</Text>
            {dayMenu.map((meal, idx) => (
              <View key={idx} style={[styles.mealRow, { backgroundColor: colors.background }]}>
                <View style={styles.mealHeader}>
                  <Ionicons name={MEAL_ICONS[meal.mealType] || 'restaurant'} size={14} color={colors.primary} />
                  <Text style={[styles.mealType, { color: colors.primary }]}>{meal.mealType}</Text>
                </View>
                <Text style={[styles.mealItems, { color: colors.textSecondary }]}>{(meal.items || []).join(' • ')}</Text>
              </View>
            ))}
          </View>
        );
      })}

      {(!menu || Object.values(menu).every(d => d.length === 0)) && !isLoading && (
        <View style={styles.emptyState}>
          <Ionicons name="restaurant-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>No menu available for your building</Text>
        </View>
      )}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  todayCard: { margin: 16, borderRadius: 16, padding: 18 },
  todayTitle: { color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 10 },
  todayMeal: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  todayMealType: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600', width: 80 },
  todayItems: { color: '#fff', fontSize: 13, flex: 1 },
  weekTitle: { fontSize: 16, fontWeight: '700', paddingHorizontal: 16, marginBottom: 10 },
  dayCard: { marginHorizontal: 16, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1 },
  dayTitle: { fontSize: 14, fontWeight: '700', marginBottom: 8 },
  mealRow: { borderRadius: 10, padding: 10, marginBottom: 6 },
  mealHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  mealType: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  mealItems: { fontSize: 13 },
  emptyState: { alignItems: 'center', paddingTop: 60 },
  emptyText: { fontSize: 14, marginTop: 8 },
});
