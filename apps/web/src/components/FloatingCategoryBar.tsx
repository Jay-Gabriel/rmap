import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { FoodCategory } from '../data/mockData';
import { theme } from '../theme';

const CATEGORIES: { id: FoodCategory; label: string; icon: ReturnType<typeof require> }[] = [
  { id: 'all', label: 'Tất cả', icon: require('../../assets/food/coffee.png') },
  { id: 'cafe', label: 'Cà phê', icon: require('../../assets/food/iced-coffee.png') },
  { id: 'food', label: 'Ăn ngon', icon: require('../../assets/food/noodles.png') },
  { id: 'dessert', label: 'Bánh ngọt', icon: require('../../assets/food/cake.png') },
  { id: 'late_night', label: 'Ăn khuya', icon: require('../../assets/food/pho.png') },
];

interface FloatingCategoryBarProps {
  active: FoodCategory;
  compact: boolean;
  onChange: (cat: FoodCategory) => void;
}

export function FloatingCategoryBar({ active, compact, onChange }: FloatingCategoryBarProps) {
  return (
    <View style={[styles.outer, compact && styles.outerCompact]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.bar, compact && styles.barCompact]}
      >
        {CATEGORIES.map((item, idx) => {
          const isActive = active === item.id;
          const prevActive = idx > 0 && active === CATEGORIES[idx - 1].id;
          return (
            <View key={item.id} style={styles.itemWrap}>
              {idx > 0 && !isActive && !prevActive && <View style={styles.sep} />}
              <Pressable
                onPress={() => onChange(item.id)}
                style={[styles.btn, compact && styles.btnCompact, isActive && styles.btnActive]}
              >
                <Image
                  source={item.icon}
                  style={[styles.icon, compact && styles.iconCompact]}
                  resizeMode="contain"
                />
                <Text style={[styles.label, compact && styles.labelCompact, isActive && styles.labelActive]}>
                  {item.label}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    top: 22,
    left: 24,
    right: 24,
    alignItems: 'center',
    zIndex: 25,
    pointerEvents: 'box-none',
  },
  outerCompact: {
    top: 74,
    left: 12,
    right: 12,
    alignItems: 'stretch',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: 40,
    paddingHorizontal: 10,
    paddingVertical: 10,
    minHeight: 78,
    borderWidth: 1,
    borderColor: theme.border,
    shadowColor: '#5B3014',
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  barCompact: {
    minHeight: 54,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: 28,
  },
  itemWrap: { flexDirection: 'row', alignItems: 'center' },
  sep: { width: 1, height: 34, backgroundColor: theme.border, marginHorizontal: 4 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 32,
  },
  btnCompact: {
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 22,
  },
  btnActive: { backgroundColor: theme.primary },
  icon: { width: 46, height: 46 },
  iconCompact: { width: 30, height: 30 },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.textPrimary,
    fontFamily: 'Be Vietnam Pro',
  },
  labelCompact: { fontSize: 13 },
  labelActive: { color: '#FFFFFF' },
});
