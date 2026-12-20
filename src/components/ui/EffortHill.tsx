import { useId, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Path, Rect } from 'react-native-svg';
import type { Zone } from '../../domain/types';
import { useTheme } from '../../theme';
import { describeEffortCurve, peakZone, smoothZones, zoneWord } from '../effort-helpers';
import { AppText } from './AppText';

export interface EffortHillProps {
  zones: readonly Zone[];
  height?: number;
  /** Fixed width; omit to fill the parent. */
  width?: number;
  /** Live position 0..1 (Guided Player). */
  progress?: number;
  tone?: 'hero' | 'surface';
  showLabels?: boolean;
  testID?: string;
}

type Pt = readonly [number, number];

function curvePath(pts: readonly Pt[]): string {
  const first = pts[0];
  if (!first) return '';
  let d = `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] ?? pts[i] ?? first;
    const p1 = pts[i] ?? first;
    const p2 = pts[i + 1] ?? p1;
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

function yAt(pts: readonly Pt[], x: number): number {
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    if (a && b && x >= a[0] && x <= b[0]) {
      const t = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return pts[pts.length - 1]?.[1] ?? 0;
}

/** Smooth "effort hill": how hard the session feels over time, in plain words rather than zone numbers. */
export function EffortHill({
  zones,
  height = 64,
  width,
  progress,
  tone = 'surface',
  showLabels = true,
  testID,
}: EffortHillProps) {
  const t = useTheme();
  const clipId = `hill${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [measured, setMeasured] = useState(0);
  const W = width ?? measured;
  const onLayout = (e: LayoutChangeEvent) => {
    if (width === undefined) setMeasured(Math.round(e.nativeEvent.layout.width));
  };

  const hero = tone === 'hero';
  const line = hero ? t.colors.accent : t.colors.primary;
  const fill = hero ? t.colors.heroTint : t.colors.primarySoft;
  const done = hero ? 'rgba(255,201,77,0.35)' : t.colors.borderStrong;
  const labelColor = hero ? t.colors.onHeroMuted : t.colors.textMuted;

  const pad = 8;
  const plotH = height - pad * 2;
  const smoothed = smoothZones(zones.length > 0 ? zones : [1, 1]);
  const n = smoothed.length;
  const pts: Pt[] = smoothed.map((z, i) => [
    n === 1 ? W / 2 : (i / (n - 1)) * W,
    pad + plotH - ((z - 0.6) / 4.8) * plotH,
  ]);
  const top = curvePath(pts);
  const area = `${top} L${W} ${height} L0 ${height} Z`;
  const cursorX = progress === undefined ? null : Math.min(1, Math.max(0, progress)) * W;
  const first = zones[0];
  const last = zones[zones.length - 1];
  const peak = peakZone(zones);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeEffortCurve(zones, progress)}
      testID={testID ?? 'effort-hill'}
      onLayout={onLayout}
      style={[styles.wrap, width === undefined ? styles.fill : { width }]}
    >
      {W > 0 ? (
        <Svg width={W} height={height}>
          <Defs>
            <ClipPath id={clipId}>
              <Rect x={0} y={0} width={cursorX ?? 0} height={height} />
            </ClipPath>
          </Defs>
          <Path d={area} fill={fill} />
          {cursorX === null ? null : <Path d={area} fill={done} clipPath={`url(#${clipId})`} />}
          <Path d={top} fill="none" stroke={line} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          {cursorX === null ? null : (
            <Circle
              cx={Math.max(7, Math.min(W - 7, cursorX))}
              cy={yAt(pts, cursorX)}
              r={7}
              fill={t.colors.accent}
              stroke={hero ? t.colors.hero : t.colors.surface}
              strokeWidth={3}
            />
          )}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      {showLabels && first !== undefined && last !== undefined && peak !== undefined ? (
        <View style={styles.labels} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <AppText variant="caption" style={{ color: labelColor }}>
            {zoneWord(first)}
          </AppText>
          <AppText variant="caption" style={{ color: labelColor }}>
            {`Peak · ${zoneWord(peak)}`}
          </AppText>
          <AppText variant="caption" style={{ color: labelColor }}>
            {zoneWord(last)}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  fill: { alignSelf: 'stretch' },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
});
