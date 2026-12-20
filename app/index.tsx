import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IntensitySparkline } from '../src/components/IntensitySparkline';
import { MovementIllustration } from '../src/components/MovementIllustration';
import { MuscleMapSvg } from '../src/components/MuscleMapSvg';
import { getVariantById, MOVEMENT_VARIANTS, sampleCurveZones } from '../src/data';

const DEMO = getVariantById('sq_goblet');
const DEMO_ROLES = [
  { displayGroup: 'quadriceps', role: 'primary' },
  { displayGroup: 'glutes', role: 'primary' },
  { displayGroup: 'hamstrings', role: 'secondary' },
  { displayGroup: 'calves_shins', role: 'secondary' },
  { displayGroup: 'hip_flexors_adductors', role: 'target_tissue' },
  { displayGroup: 'chest', role: 'target_tissue' },
  { displayGroup: 'abs_obliques', role: 'stabilizer' },
  { displayGroup: 'lower_back', role: 'stabilizer' },
] as const;
const CURVE = sampleCurveZones({ shape: 'pyramid', startZone: 2, peakZone: 5, endZone: 1 }, 12);

export default function HomeScreen() {
  const [showAll, setShowAll] = useState(false);
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Workout</Text>
        <Text style={styles.subtitle}>Visual asset preview</Text>

        <Text style={styles.h2}>Muscle map (P / S / T / stabilizer demo)</Text>
        {DEMO ? <MuscleMapSvg roles={DEMO_ROLES} showStabilizers /> : null}
        <Text style={styles.h2}>Compact</Text>
        {DEMO ? <MuscleMapSvg roles={DEMO_ROLES} mode="compact" /> : null}

        <Text style={styles.h2}>Movement illustration</Text>
        {DEMO ? <MovementIllustration assetSetId={DEMO.assetSetId} /> : null}

        <Text style={styles.h2}>Intensity curve (pyramid, cursor 40%)</Text>
        <IntensitySparkline zones={CURVE} progress={0.4} />

        <Pressable accessibilityRole="button" onPress={() => setShowAll((s) => !s)} style={styles.btn} testID="toggle-gallery">
          <Text style={styles.btnText}>{showAll ? 'Hide' : 'Show'} all {MOVEMENT_VARIANTS.length} illustrations</Text>
        </Pressable>
        {showAll
          ? MOVEMENT_VARIANTS.map((v) => (
              <View key={v.id} style={styles.card}>
                <Text style={styles.h2}>{v.name}</Text>
                <MovementIllustration assetSetId={v.assetSetId} width={260} />
              </View>
            ))
          : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { alignItems: 'center', padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 16, color: '#4B5563', textAlign: 'center' },
  h2: { fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 12 },
  btn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#1F2937', marginTop: 16 },
  btnText: { color: '#FFFFFF', fontWeight: '600' },
  card: { alignItems: 'center', borderTopWidth: 1, borderColor: '#E5E7EB', paddingTop: 8, width: '100%' },
});
