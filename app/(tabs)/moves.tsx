import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ExerciseDetailModal } from '../../src/components/ExerciseDetailModal';
import { MovementThumb } from '../../src/components/MovementIllustration';
import { AppText, Chip, FadeIn, Icon, PressableScale, Screen } from '../../src/components/ui';
import { MOVEMENT_VARIANTS } from '../../src/data/exercises';
import type { MovementPattern } from '../../src/domain/types';
import { useTheme, useThemedStyles, type Theme } from '../../src/theme';

type Category = 'all' | 'legs' | 'push' | 'pull' | 'core' | 'cardio' | 'mobility';

const CATEGORIES: ReadonlyArray<{ id: Category; label: string; patterns: readonly MovementPattern[] }> = [
  { id: 'all', label: 'All', patterns: [] },
  { id: 'legs', label: 'Legs', patterns: ['squat', 'hinge', 'lunge'] },
  { id: 'push', label: 'Push', patterns: ['push_h', 'push_v'] },
  { id: 'pull', label: 'Pull', patterns: ['pull_h', 'pull_v'] },
  { id: 'core', label: 'Core & carry', patterns: ['core_anti_ext', 'core_anti_rot', 'core_anti_lat', 'carry_loco'] },
  { id: 'cardio', label: 'Cardio', patterns: ['cardio_cyclic'] },
  { id: 'mobility', label: 'Mobility & breath', patterns: ['mobility'] },
];

export default function MovesScreen() {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const [category, setCategory] = useState<Category>('all');
  const [query, setQuery] = useState('');
  const [officeOnly, setOfficeOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const results = useMemo(() => {
    const cat = CATEGORIES.find((c) => c.id === category);
    const q = query.trim().toLowerCase();
    return MOVEMENT_VARIANTS.filter((v) => {
      if (cat && cat.patterns.length > 0 && !cat.patterns.includes(v.pattern)) return false;
      if (officeOnly && !v.officeSafe) return false;
      if (q && !v.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [category, officeOnly, query]);

  return (
    <View style={styles.flex}>
      <Screen testID="moves-screen">
        <FadeIn>
          <View style={styles.header}>
            <AppText variant="title" accessibilityRole="header">
              Moves
            </AppText>
            <AppText color="textMuted">Every movement in the library, with step-by-step form and the muscles it works.</AppText>
          </View>
        </FadeIn>

        <View style={styles.search}>
          <Icon name="search" size={20} color={t.colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search moves"
            placeholderTextColor={t.colors.textMuted}
            accessibilityLabel="Search moves"
            autoCorrect={false}
            style={styles.input}
            testID="moves-search"
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
          {CATEGORIES.map((c) => (
            <Chip
              key={c.id}
              label={c.label}
              role="radio"
              selected={category === c.id}
              onPress={() => setCategory(c.id)}
              testID={`moves-cat-${c.id}`}
            />
          ))}
          <Chip
            label="Office-friendly"
            icon="sparkle"
            showCheck
            role="checkbox"
            selected={officeOnly}
            onPress={() => setOfficeOnly((v) => !v)}
            testID="moves-office"
          />
        </ScrollView>

        <AppText variant="caption" color="textMuted" accessibilityLiveRegion="polite">
          {`${results.length} ${results.length === 1 ? 'move' : 'moves'}`}
        </AppText>

        <View style={styles.grid}>
          {results.map((v, i) => (
            <FadeIn key={v.id} delay={Math.min(i, 8) * 30} style={styles.cell}>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`${v.name}. Open form guide`}
                onPress={() => setOpenId(v.id)}
                haptic="selection"
                style={styles.card}
                testID={`moves-item-${v.id}`}
              >
                <View style={[styles.thumbBg, { backgroundColor: t.colors.tints[i % 4] }]}>
                  <View style={styles.plate}>
                    <MovementThumb assetSetId={v.assetSetId} size={76} />
                  </View>
                </View>
                <AppText variant="label" numberOfLines={2}>
                  {v.name}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  {`${v.posture.charAt(0).toUpperCase()}${v.posture.slice(1)} · impact ${v.impactTier}`}
                </AppText>
              </PressableScale>
            </FadeIn>
          ))}
        </View>

        {results.length === 0 ? (
          <AppText color="textMuted" align="center">
            No moves match that yet. Try another word or category.
          </AppText>
        ) : null}
      </Screen>

      <ExerciseDetailModal variantId={openId} visible={openId !== null} onClose={() => setOpenId(null)} />
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: t.colors.bg },
    header: { gap: 6 },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 50,
      paddingHorizontal: 14,
      borderRadius: t.radii.lg,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    input: { flex: 1, minHeight: 46, fontFamily: t.fonts.semibold, fontSize: 16, color: t.colors.text },
    chipsScroll: { marginHorizontal: -t.space.xl },
    chips: { gap: 8, paddingHorizontal: t.space.xl },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
    cell: { width: '48.3%' },
    card: {
      flex: 1,
      padding: 10,
      gap: 6,
      borderRadius: t.radii.lg,
      backgroundColor: t.colors.surface,
      borderWidth: t.isDark ? 1 : 0,
      borderColor: t.colors.border,
      boxShadow: `0px 4px 14px ${t.colors.shadow}`,
    },
    thumbBg: { height: 92, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    plate: {
      width: 96,
      height: 80,
      borderRadius: 12,
      backgroundColor: t.colors.plate,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
  });
