import { memo, useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';
import type { MuscleDisplayGroup, MuscleRole, MuscleRoleAssignment } from '../domain/types';
import {
  BODY_SILHOUETTE_PATHS,
  MUSCLE_REGIONS,
  describeMuscleRoles,
  resolveGroupRoles,
} from '../data/muscle-map-geometry';
import { COLOR_ROLES, useTheme } from '../theme';

const MM = COLOR_ROLES.muscleMap;

export const MUSCLE_ROLE_COLORS = {
  primary: MM.primary,
  secondary: MM.secondary,
  target_tissue: MM.targetTissue,
  stabilizer: MM.stabilizer,
} as const;

const ROLE_LETTER: Partial<Record<MuscleRole, string>> = {
  primary: 'P',
  secondary: 'S',
  target_tissue: 'T',
};

export interface MuscleMapSvgProps {
  roles: ReadonlyArray<Pick<MuscleRoleAssignment, 'displayGroup' | 'role'>>;
  /** `compact` = L2 live mini-map; `detail` = exercise card. */
  mode?: 'compact' | 'detail';
  showStabilizers?: boolean;
  width?: number;
  testID?: string;
}

const BACK_OFFSET = 120;

interface RegionStyle {
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeDasharray?: string;
}

function styleFor(role: MuscleRole | undefined, hatchUrl: string, showStabilizers: boolean): RegionStyle {
  switch (role) {
    case 'primary':
      return { fill: MUSCLE_ROLE_COLORS.primary, stroke: MM.primaryStroke, strokeWidth: 0.8 };
    case 'secondary':
      return { fill: hatchUrl, stroke: MUSCLE_ROLE_COLORS.secondary, strokeWidth: 1.2 };
    case 'target_tissue':
      return {
        fill: MM.targetTissueFill,
        stroke: MUSCLE_ROLE_COLORS.target_tissue,
        strokeWidth: 1.8,
        strokeDasharray: '1.5 2.5',
      };
    case 'stabilizer':
      if (showStabilizers) {
        return { fill: 'none', stroke: MUSCLE_ROLE_COLORS.stabilizer, strokeWidth: 1.1, strokeDasharray: '1 2.5' };
      }
      return { fill: MM.inactiveFill, stroke: MM.inactiveStroke, strokeWidth: 0.6 };
    default:
      return { fill: MM.inactiveFill, stroke: MM.inactiveStroke, strokeWidth: 0.6 };
  }
}

export const MuscleMapSvg = memo(function MuscleMapSvg({
  roles,
  mode = 'detail',
  showStabilizers = false,
  width,
  testID,
}: MuscleMapSvgProps) {
  const compact = mode === 'compact';
  const theme = useTheme();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const hatchId = `hatch${uid}`;
  const hatchUrl = `url(#${hatchId})`;
  const resolved = resolveGroupRoles(roles);
  const w = width ?? (compact ? 130 : 280);
  const label = describeMuscleRoles(roles, showStabilizers);
  const badged = new Set<MuscleDisplayGroup>();

  const present = (role: MuscleRole) => Object.values(resolved).filter((r) => r === role).length;
  const chips: Array<{ role: MuscleRole; letter: string; text: string; count: number }> = [
    { role: 'primary', letter: 'P', text: 'Primary', count: present('primary') },
    { role: 'secondary', letter: 'S', text: 'Secondary', count: present('secondary') },
    { role: 'target_tissue', letter: 'T', text: 'Target tissue', count: present('target_tissue') },
  ];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      testID={testID ?? 'muscle-map'}
      style={[styles.wrap, { backgroundColor: theme.colors.plate }]}
    >
      <Svg
        width={w}
        height={(w * 214) / 220}
        viewBox="0 0 220 214"
      >
        <Defs>
          <Pattern id={hatchId} patternUnits="userSpaceOnUse" width={5} height={5} patternTransform="rotate(45)">
            <Rect width={5} height={5} fill={MM.hatchBg} />
            <Line x1={0} y1={0} x2={0} y2={5} stroke={MUSCLE_ROLE_COLORS.secondary} strokeWidth={2.2} />
          </Pattern>
        </Defs>
        {(['front', 'back'] as const).map((view) => (
          <G key={view} transform={view === 'back' ? `translate(${BACK_OFFSET} 0)` : undefined}>
            {BODY_SILHOUETTE_PATHS.map((d) => (
              <Path key={d} d={d} fill={MM.bodyFill} stroke={MM.bodyStroke} strokeWidth={1} />
            ))}
            {MUSCLE_REGIONS.filter((r) => r.view === view).map((r) => {
              const role = resolved[r.group];
              const s = styleFor(role, hatchUrl, showStabilizers);
              return (
                <Path
                  key={`${view}-${r.group}`}
                  d={r.path}
                  fill={s.fill}
                  stroke={s.stroke}
                  strokeWidth={s.strokeWidth}
                  strokeDasharray={s.strokeDasharray}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}
            {MUSCLE_REGIONS.filter((r) => r.view === view).map((r) => {
              const role = resolved[r.group];
              const letter = role ? ROLE_LETTER[role] : undefined;
              if (!role || !letter || badged.has(r.group)) return null;
              badged.add(r.group);
              const color = MUSCLE_ROLE_COLORS[role];
              return (
                <G key={`badge-${view}-${r.group}`}>
                  <Circle cx={r.center[0]} cy={r.center[1]} r={compact ? 6 : 5.5} fill={MM.markerFill} stroke={color} strokeWidth={1.4} />
                  <SvgText
                    x={r.center[0]}
                    y={r.center[1] + 3.4}
                    fontSize={compact ? 9 : 8}
                    fontWeight="700"
                    fill={color}
                    textAnchor="middle"
                  >
                    {letter}
                  </SvgText>
                </G>
              );
            })}
            <SvgText x={50} y={211} fontSize={10} fill={MM.label} textAnchor="middle" fontWeight="600">
              {view === 'front' ? 'Front' : 'Back'}
            </SvgText>
          </G>
        ))}
      </Svg>
      <View style={styles.legend}>
        {chips.map((c) => (
          <View key={c.role} style={[styles.chip, { borderColor: MUSCLE_ROLE_COLORS[c.role] }]}>
            <Text style={[styles.chipLetter, { color: MUSCLE_ROLE_COLORS[c.role] }]}>{c.letter}</Text>
            <Text style={styles.chipText}>{compact ? String(c.count) : `${c.text} (${c.count})`}</Text>
          </View>
        ))}
        {showStabilizers ? (
          <View style={[styles.chip, styles.chipStabilizer]}>
            <Text style={styles.chipText}>{compact ? 'Stab.' : 'Stabilizer (dotted outline)'}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', padding: 10, borderRadius: 16 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: MM.chipBg,
  },
  chipStabilizer: { borderColor: MM.stabilizer, borderStyle: 'dotted' },
  chipLetter: { fontSize: 12, fontFamily: 'Nunito_900Black' },
  chipText: { fontSize: 12, fontFamily: 'Nunito_700Bold', color: MM.chipText },
});
