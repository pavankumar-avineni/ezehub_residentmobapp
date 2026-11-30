import { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export function SkeletonBox({ width = '100%', height = 16, borderRadius = 8, style }) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.divider,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function CardListSkeleton({ count = 4 }) {
  const { colors } = useTheme();
  return (
    <View style={styles.listWrap}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.cardBorder },
          ]}
        >
          <View style={styles.rowBetween}>
            <SkeletonBox width="62%" height={15} />
            <SkeletonBox width={64} height={20} borderRadius={6} />
          </View>
          <SkeletonBox width="45%" height={11} style={{ marginTop: 10 }} />
        </View>
      ))}
    </View>
  );
}

export function HomeSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={styles.homeWrap}>
      <View style={[styles.rowBetween, { marginBottom: 20 }]}>
        <View style={{ gap: 8 }}>
          <SkeletonBox width={90} height={13} />
          <SkeletonBox width={150} height={26} />
        </View>
        <SkeletonBox width={48} height={48} borderRadius={24} />
      </View>

      <SkeletonBox width="100%" height={88} borderRadius={20} style={{ marginBottom: 16 }} />

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.cardBorder, marginBottom: 14 },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <SkeletonBox width={44} height={44} borderRadius={12} />
          <View style={{ flex: 1, gap: 8 }}>
            <SkeletonBox width="55%" height={15} />
            <SkeletonBox width="75%" height={12} />
          </View>
        </View>
      </View>

      <SkeletonBox width={115} height={17} style={{ marginTop: 8, marginBottom: 14 }} />
      <View style={styles.grid}>
        {Array.from({ length: 6 }).map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.gridCard,
              { backgroundColor: colors.surface, borderColor: colors.cardBorder },
            ]}
          >
            <SkeletonBox width={42} height={42} borderRadius={12} style={{ marginBottom: 14 }} />
            <SkeletonBox width="65%" height={14} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  listWrap: { paddingHorizontal: 20, gap: 10 },
  homeWrap: { paddingHorizontal: 20 },
  card: { borderRadius: 14, padding: 16, borderWidth: 1 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14 },
  gridCard: { width: '47.5%', borderRadius: 16, padding: 16, borderWidth: 1 },
});