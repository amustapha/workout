import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { MOVEMENT_VARIANTS } from '../data/exercises';
import {
  ILLUSTRATION_GROUND_Y,
  ILLUSTRATION_VIEWBOX,
  getFrameCaption,
  getIllustrationPose,
  type Arrow,
  type FrameKey,
  type Pt,
  type Shape,
} from '../data/illustration-poses';
import {
  getCycleDurationMs,
  getKeyframeProgress,
  getReducedMotionStops,
  interpolatePoseCycle,
  wrapProgress,
  type InterpolatedPoseFrame,
} from '../data/pose-interpolation';
import type { MovementVariant } from '../domain/types';
import { COLOR_ROLES, useReducedMotion, useTheme, useThemedStyles, type Theme } from '../theme';
import { AppText } from './ui/AppText';
import { IconButton } from './ui/Bits';
import { Chip } from './ui/Chip';

// Figures are always drawn on a light "plate" so line art reads the same in light and dark themes.
const IL = COLOR_ROLES.illustration;
const INK = IL.ink;
const FAR = IL.far;
const PROP = IL.prop;
const MISTAKE = IL.mistake;
const ACCENT = IL.accent;
const BREATH_RING = IL.breathRing;
/** Throttle SVG pose reconciliation to ~30fps to cut JS/SVG work on mobile. */
const MIN_FRAME_STEP_MS = 33;

function movementCueFor(variant: MovementVariant, isIsometric: boolean, showMistake: boolean): string {
  if (showMistake) return getFrameCaption(variant, 'mistake');
  if (isIsometric) return variant.instructions.breathing;
  return variant.instructions.steps[0] ?? variant.instructions.setup[0] ?? variant.name;
}

function arrowPath(a: Arrow): string {
  const [x1, y1] = a.from;
  const [x2, y2] = a.to;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const h = 3.4;
  const p = (da: number): string => `${x2 - h * Math.cos(ang + da)} ${y2 - h * Math.sin(ang + da)}`;
  return `M${x1} ${y1} L${x2} ${y2} M${p(0.45)} L${x2} ${y2} L${p(-0.45)}`;
}

function ShapeEl({ s, stroke = PROP }: { s: Shape; stroke?: string }) {
  switch (s.t) {
    case 'rect':
      return <Rect x={s.x} y={s.y} width={s.w} height={s.h} fill={IL.shapeFill} stroke={stroke} strokeWidth={0.8} />;
    case 'circle':
      return <Circle cx={s.cx} cy={s.cy} r={s.r} fill="none" stroke={stroke} strokeWidth={1.6} />;
    case 'line':
      return <Line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={stroke} strokeWidth={s.w ?? 1.6} strokeLinecap="round" />;
  }
}

function Seg({ a, b, color, w = 3.2 }: { a: Pt; b: Pt; color: string; w?: number }) {
  return <Line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={w} strokeLinecap="round" />;
}

export interface PoseFigureProps {
  assetSetId: string;
  frameKey?: FrameKey;
  /** Optional continuously interpolated frame; takes precedence over `frameKey`. */
  interpolated?: InterpolatedPoseFrame;
  width: number;
  /** Thumbnail mode: no cue arrows, landmark ring, breathing cue, or mistake badge. */
  minimal?: boolean;
}

/** The stick-figure drawing for a static keyframe or continuously interpolated pose. */
export const PoseFigure = memo(function PoseFigure({
  assetSetId,
  frameKey = 'peak',
  interpolated,
  width,
  minimal = false,
}: PoseFigureProps) {
  const pose = getIllustrationPose(assetSetId);
  if (!pose) return null;

  const staticFrame = pose.frames[frameKey];
  const j = interpolated ? interpolated.joints : staticFrame.joints;
  const dynamicShapes = interpolated ? interpolated.shapes : staticFrame.shapes;
  const arrows = interpolated ? interpolated.arrows : staticFrame.arrows;
  const breathingCue = !minimal && interpolated ? interpolated.breathingCue : undefined;

  const mistake = !interpolated && frameKey === 'mistake' && !minimal;
  const ink = mistake ? MISTAKE : INK;
  const vb = ILLUSTRATION_VIEWBOX;

  return (
    <Svg width={width} height={(width * vb.height) / vb.width} viewBox={`${vb.x} ${vb.y} ${vb.width} ${vb.height}`}>
      <Line x1={0} y1={ILLUSTRATION_GROUND_Y} x2={100} y2={ILLUSTRATION_GROUND_Y} stroke={FAR} strokeWidth={0.8} />
      {pose.props.map((s, i) => (
        <ShapeEl key={`p${i}`} s={s} />
      ))}
      {dynamicShapes.map((s, i) => (
        <ShapeEl key={`f${i}`} s={s} />
      ))}
      {pose.band ? (
        <G>
          <Circle cx={pose.band[0]} cy={pose.band[1]} r={1.8} fill={ACCENT} />
          <Line
            x1={pose.band[0]}
            y1={pose.band[1]}
            x2={j.wrist[0]}
            y2={j.wrist[1]}
            stroke={ACCENT}
            strokeWidth={1.2}
            strokeDasharray="2 1.5"
          />
        </G>
      ) : null}
      {breathingCue ? (
        <Circle
          cx={breathingCue.cx}
          cy={breathingCue.cy}
          r={breathingCue.radius}
          fill="none"
          stroke={BREATH_RING}
          strokeOpacity={breathingCue.opacity}
          strokeWidth={1.4}
        />
      ) : null}
      {j.knee2 && j.ankle2 ? (
        <G>
          <Seg a={j.hip} b={j.knee2} color={FAR} />
          <Seg a={j.knee2} b={j.ankle2} color={FAR} />
        </G>
      ) : null}
      {j.elbow2 && j.wrist2 ? (
        <G>
          <Seg a={j.shoulder} b={j.elbow2} color={FAR} w={2.6} />
          <Seg a={j.elbow2} b={j.wrist2} color={FAR} w={2.6} />
        </G>
      ) : null}
      <Seg a={j.hip} b={j.neck} color={ink} w={3.6} />
      <Seg a={j.hip} b={j.knee} color={ink} />
      <Seg a={j.knee} b={j.ankle} color={ink} />
      <Seg a={j.shoulder} b={j.elbow} color={ink} w={2.8} />
      <Seg a={j.elbow} b={j.wrist} color={ink} w={2.8} />
      <Circle cx={j.head[0]} cy={j.head[1]} r={5.5} fill={IL.head} stroke={ink} strokeWidth={2.4} />
      {pose.held ? <Rect x={j.wrist[0] - 3.5} y={j.wrist[1] - 2} width={7} height={4} rx={1} fill={IL.held} /> : null}
      {minimal ? null : (
        <Circle cx={pose.landmark.x} cy={pose.landmark.y} r={3.4} fill="none" stroke={ACCENT} strokeWidth={1.2} />
      )}
      {minimal
        ? null
        : arrows.map((a, i) => (
            <Path
              key={`a${i}`}
              d={arrowPath(a)}
              fill="none"
              stroke={ACCENT}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
      {mistake ? (
        <G>
          <Circle cx={90} cy={2} r={6} fill={IL.mistakeSoft} stroke={MISTAKE} strokeWidth={1.4} />
          <SvgText x={90} y={5.4} fontSize={9} fontWeight="700" fill={MISTAKE} textAnchor="middle">
            ✕
          </SvgText>
        </G>
      ) : null}
    </Svg>
  );
});

/** Small decorative thumbnail (peak frame) for exercise tiles and lists. */
export function MovementThumb({ assetSetId, size = 64 }: { assetSetId: string; size?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <PoseFigure assetSetId={assetSetId} width={size} minimal />
    </View>
  );
}

export interface MovementIllustrationProps {
  assetSetId: string;
  width?: number;
  initialFrame?: FrameKey;
  /** Overrides the OS reduce-motion setting (mainly for tests). */
  reducedMotion?: boolean;
  showPlayToggle?: boolean;
  /** Hide extra badges, mistake toggle, and caption (compact player card). */
  compact?: boolean;
  testID?: string;
}

export const MovementIllustration = memo(function MovementIllustration({
  assetSetId,
  width = 300,
  initialFrame = 'setup',
  reducedMotion,
  showPlayToggle = true,
  compact = false,
  testID,
}: MovementIllustrationProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const pose = getIllustrationPose(assetSetId);
  const variant = useMemo(() => MOVEMENT_VARIANTS.find((v) => v.assetSetId === assetSetId), [assetSetId]);
  const reduced = useReducedMotion(reducedMotion);

  const initialProgress = pose ? getKeyframeProgress(pose, initialFrame) : 0;
  const [progress, setProgress] = useState<number>(initialProgress);
  const [showMistake, setShowMistake] = useState<boolean>(initialFrame === 'mistake');
  const [playing, setPlaying] = useState<boolean>(() => !reduced && initialFrame !== 'mistake');
  const [appActive, setAppActive] = useState<boolean>(() => AppState.currentState !== 'background');
  const lastTimeRef = useRef<number | null>(null);

  const cycleDurationMs = variant ? getCycleDurationMs(variant) : 2800;
  const canAutoPlay = showPlayToggle && !reduced;
  const shouldAnimate = playing && canAutoPlay && !showMistake && appActive;

  useEffect(() => {
    setProgress(initialProgress);
    setShowMistake(initialFrame === 'mistake');
    lastTimeRef.current = null;
  }, [assetSetId, initialFrame, initialProgress]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setAppActive(state !== 'background'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);

  useEffect(() => {
    if (!shouldAnimate) {
      lastTimeRef.current = null;
      return undefined;
    }
    let rafId = 0;
    const tick = (now: number) => {
      const prev = lastTimeRef.current;
      if (prev === null) {
        lastTimeRef.current = now;
      } else {
        const elapsed = now - prev;
        if (elapsed < 0) {
          lastTimeRef.current = now;
        } else if (elapsed >= MIN_FRAME_STEP_MS) {
          lastTimeRef.current = now;
          const dt = Math.min(elapsed, 100);
          setProgress((p) => wrapProgress(p + dt / cycleDurationMs));
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      lastTimeRef.current = null;
    };
  }, [shouldAnimate, cycleDurationMs]);

  if (!pose || !variant) {
    return (
      <AppText accessibilityRole="alert" color="textMuted">
        Illustration unavailable for this exercise.
      </AppText>
    );
  }

  const interpolated = interpolatePoseCycle(pose, progress);
  const reducedStops = reduced ? getReducedMotionStops(pose) : [];
  const activePhaseLabel = showMistake ? '✕ Common Mistake' : interpolated.phaseLabel;
  const cueText = movementCueFor(variant, interpolated.isIsometric, showMistake);
  const progressPct = Math.round(progress * 100);

  const handlePlayToggle = () => {
    if (showMistake) {
      setShowMistake(false);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  };

  const handleStep = (delta: number) => {
    setPlaying(false);
    setShowMistake(false);
    setProgress((p) => wrapProgress(p + delta));
  };

  const figureA11yLabel = showMistake
    ? `${variant.name}. Common mistake comparison, ${pose.camera} view, ${pose.posture} posture. ${cueText}`
    : `${variant.name}. ${interpolated.phaseLabel} phase, ${pose.camera} view, ${pose.posture} posture. ${cueText}`;

  const playIcon = playing && !showMistake ? 'pause' : 'play';
  const playLabel = playing && !showMistake ? 'Pause animation' : 'Play animation';

  return (
    <View style={styles.wrap} testID={testID ?? 'movement-illustration'}>
      <View style={styles.plate}>
        <View style={styles.topRow}>
          {compact ? null : (
            <View style={styles.badges}>
              <AppText variant="caption" style={styles.badge} testID="illustration-camera">
                {pose.camera === 'side' ? 'Side view' : 'Front view'}
              </AppText>
              <AppText variant="caption" style={styles.badge}>
                {`${pose.posture[0]?.toUpperCase()}${pose.posture.slice(1)}`}
              </AppText>
            </View>
          )}
          <AppText
            variant="caption"
            style={[styles.phasePill, showMistake ? styles.phasePillMistake : styles.phasePillActive]}
            testID="illustration-phase"
          >
            {activePhaseLabel}
          </AppText>
        </View>

        <View accessible accessibilityRole="image" accessibilityLabel={figureA11yLabel}>
          {showMistake ? (
            <PoseFigure assetSetId={assetSetId} frameKey="mistake" width={width} />
          ) : (
            <PoseFigure assetSetId={assetSetId} interpolated={interpolated} width={width} />
          )}
        </View>

        {showMistake ? null : (
          <View style={styles.progressTrack} testID="illustration-progress">
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
        )}

        {compact ? null : (
          <AppText variant="caption" style={styles.landmark}>{`◎ ${pose.landmark.label} (stays fixed)`}</AppText>
        )}
      </View>

      <View style={styles.controls}>
        {canAutoPlay ? (
          <IconButton
            icon={playIcon}
            label={playLabel}
            onPress={handlePlayToggle}
            tone="muted"
            size={40}
            testID="illustration-play"
          />
        ) : null}

        {reduced ? (
          <View style={styles.scrubberRow}>
            <IconButton
              icon="chevronLeft"
              label="Step backward"
              onPress={() => handleStep(-0.25)}
              tone="muted"
              size={38}
              testID="illustration-prev"
            />
            <View style={styles.stopsRow}>
              {reducedStops.map((stop) => {
                const isActive = !showMistake && Math.abs(progress - stop.progress) < 0.08;
                return (
                  <Pressable
                    key={stop.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Jump to ${stop.label}`}
                    onPress={() => {
                      setPlaying(false);
                      setShowMistake(false);
                      setProgress(stop.progress);
                    }}
                    style={[styles.stopPill, isActive ? styles.stopPillActive : null]}
                    testID={`illustration-stop-${stop.label.toLowerCase()}`}
                  >
                    <AppText variant="caption" style={isActive ? styles.stopLabelActive : styles.stopLabel}>
                      {stop.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            <IconButton
              icon="chevronRight"
              label="Step forward"
              onPress={() => handleStep(0.25)}
              tone="muted"
              size={38}
              testID="illustration-next"
            />
          </View>
        ) : null}

        {compact ? null : (
          <Chip
            size="sm"
            role="button"
            label="✕ Common Mistake"
            accessibilityLabel={showMistake ? 'Hide common mistake and resume animation' : 'Show common mistake'}
            selected={showMistake}
            onPress={() => setShowMistake((m) => !m)}
            testID="illustration-mistake-toggle"
          />
        )}
      </View>

      {reduced ? (
        <AppText variant="caption" color="textMuted" align="center">
          Reduce motion is on. Step through the movement manually.
        </AppText>
      ) : null}

      {compact ? null : (
        <AppText
          variant="small"
          align="center"
          style={{ color: showMistake ? t.colors.warning : t.colors.text }}
          testID="illustration-caption"
        >
          {cueText}
        </AppText>
      )}
    </View>
  );
});

const createStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', gap: 10, alignSelf: 'stretch' },
    plate: {
      alignSelf: 'stretch',
      alignItems: 'center',
      gap: 6,
      padding: 12,
      borderRadius: t.radii.lg,
      backgroundColor: t.colors.plate,
      borderWidth: t.isDark ? 0 : 1,
      borderColor: t.colors.border,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      alignSelf: 'stretch',
      gap: 8,
    },
    badges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
    badge: {
      color: IL.badgeText,
      backgroundColor: IL.badgeBg,
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 3,
      overflow: 'hidden',
    },
    phasePill: {
      borderRadius: 10,
      paddingHorizontal: 9,
      paddingVertical: 3,
      overflow: 'hidden',
      marginLeft: 'auto',
    },
    phasePillActive: {
      color: IL.phaseText,
      backgroundColor: IL.phaseBg,
    },
    phasePillMistake: {
      color: IL.mistake,
      backgroundColor: IL.mistakeSoft,
    },
    progressTrack: {
      width: '82%',
      height: 3,
      borderRadius: 2,
      backgroundColor: IL.progressTrack,
      overflow: 'hidden',
      marginTop: 2,
    },
    progressFill: {
      height: '100%',
      backgroundColor: ACCENT,
      borderRadius: 2,
    },
    landmark: { color: ACCENT },
    controls: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexWrap: 'wrap',
      gap: 10,
    },
    scrubberRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    stopsRow: {
      flexDirection: 'row',
      gap: 4,
    },
    stopPill: {
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 10,
      backgroundColor: t.colors.surfaceMuted,
    },
    stopPillActive: {
      backgroundColor: t.colors.primarySoft,
    },
    stopLabel: {
      color: t.colors.textSecondary,
    },
    stopLabelActive: {
      color: t.colors.onPrimarySoft,
    },
  });
