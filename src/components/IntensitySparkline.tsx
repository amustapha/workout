import { StyleSheet, View } from 'react-native';
import Svg, { Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import type { Zone } from '../domain/types';
import { describeIntensityCurve } from '../data/intensity-sampling';

/** Light→dark single-hue ramp: zone is readable from lightness and bar height, never hue alone. */
export const ZONE_COLORS: Record<Zone, string> = {
  1: '#DCE9F5',
  2: '#A9CBE6',
  3: '#6FA3D1',
  4: '#3B6EA8',
  5: '#1B3A66',
};

export interface IntensitySparklineProps {
  zones: readonly Zone[];
  /** Live cursor position 0..1 (Guided Player / Curve Picker). */
  progress?: number;
  width?: number;
  height?: number;
  compact?: boolean;
  testID?: string;
}

export function IntensitySparkline({
  zones,
  progress,
  width = 280,
  height,
  compact = false,
  testID,
}: IntensitySparklineProps) {
  const H = height ?? (compact ? 36 : 72);
  const axis = compact ? 0 : 18;
  const top = 8;
  const bottom = 4;
  const plotW = width - axis - 2;
  const plotH = H - top - bottom;
  const n = Math.max(1, zones.length);
  const barW = plotW / n;
  const yFor = (z: number) => top + plotH - (z / 5) * plotH;
  const topLine = zones
    .map((z, i) => `${i === 0 ? 'M' : 'L'}${axis + i * barW} ${yFor(z)} L${axis + (i + 1) * barW} ${yFor(z)}`)
    .join(' ');
  const cursorX = progress === undefined ? null : axis + Math.min(1, Math.max(0, progress)) * plotW;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeIntensityCurve(zones, progress)}
      testID={testID ?? 'intensity-sparkline'}
      style={styles.wrap}
    >
      <Svg width={width} height={H} viewBox={`0 0 ${width} ${H}`}>
        {compact
          ? null
          : ([1, 3, 5] as const).map((z) => (
              <SvgText key={z} x={0} y={yFor(z) + 3} fontSize={9} fill="#4B5563" fontWeight="600">
                {`Z${z}`}
              </SvgText>
            ))}
        {([1, 2, 3, 4, 5] as const).map((z) => (
          <Line key={`g${z}`} x1={axis} x2={axis + plotW} y1={yFor(z)} y2={yFor(z)} stroke="#E5E7EB" strokeWidth={0.6} />
        ))}
        {zones.map((z, i) => (
          <Rect
            key={`b${i}`}
            x={axis + i * barW + 0.5}
            y={yFor(z)}
            width={Math.max(1, barW - 1)}
            height={top + plotH - yFor(z)}
            fill={ZONE_COLORS[z]}
            stroke="#1F2937"
            strokeWidth={0.5}
          />
        ))}
        {!compact && barW >= 14
          ? zones.map((z, i) => (
              <SvgText
                key={`t${i}`}
                x={axis + i * barW + barW / 2}
                y={yFor(z) - 2}
                fontSize={8}
                fill="#1F2937"
                textAnchor="middle"
                fontWeight="700"
              >
                {z}
              </SvgText>
            ))
          : null}
        <Path d={topLine} fill="none" stroke="#111827" strokeWidth={1.5} strokeLinejoin="round" />
        {cursorX === null ? null : (
          <>
            <Line x1={cursorX} x2={cursorX} y1={2} y2={H - bottom} stroke="#FFFFFF" strokeWidth={4} />
            <Line x1={cursorX} x2={cursorX} y1={2} y2={H - bottom} stroke="#111827" strokeWidth={2} />
            <Polygon points={`${cursorX - 4},0 ${cursorX + 4},0 ${cursorX},6`} fill="#111827" />
          </>
        )}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignSelf: 'flex-start' } });
