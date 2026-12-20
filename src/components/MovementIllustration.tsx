import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { MOVEMENT_VARIANTS } from '../data/exercises';
import {
  FRAME_KEYS,
  FRAME_LABELS,
  ILLUSTRATION_GROUND_Y,
  ILLUSTRATION_VIEWBOX,
  getFrameCaption,
  getIllustrationPose,
  type Arrow,
  type FrameKey,
  type Pt,
  type Shape,
} from '../data/illustration-poses';

const INK = '#1F2937';
const FAR = '#9CA3AF';
const PROP = '#6B7280';
const MISTAKE = '#92400E';
const ACCENT = '#1765A3';
const PLAY_ORDER: readonly FrameKey[] = ['setup', 'peak', 'finish'];

export interface MovementIllustrationProps {
  assetSetId: string;
  width?: number;
  initialFrame?: FrameKey;
  /** Overrides the OS reduce-motion setting (mainly for tests). */
  reducedMotion?: boolean;
  showPlayToggle?: boolean;
  testID?: string;
}

function useReducedMotion(override?: boolean): boolean {
  const [system, setSystem] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setSystem(v)).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystem);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return override ?? system;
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
      return <Rect x={s.x} y={s.y} width={s.w} height={s.h} fill="#E5E7EB" stroke={stroke} strokeWidth={0.8} />;
    case 'circle':
      return <Circle cx={s.cx} cy={s.cy} r={s.r} fill="none" stroke={stroke} strokeWidth={1.6} />;
    case 'line':
      return <Line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={stroke} strokeWidth={s.w ?? 1.6} strokeLinecap="round" />;
  }
}

function Seg({ a, b, color, w = 3.2 }: { a: Pt; b: Pt; color: string; w?: number }) {
  return <Line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={w} strokeLinecap="round" />;
}

export function MovementIllustration({
  assetSetId,
  width = 300,
  initialFrame = 'setup',
  reducedMotion,
  showPlayToggle = true,
  testID,
}: MovementIllustrationProps) {
  const pose = getIllustrationPose(assetSetId);
  const variant = MOVEMENT_VARIANTS.find((v) => v.assetSetId === assetSetId);
  const [frameKey, setFrameKey] = useState<FrameKey>(initialFrame);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion(reducedMotion);
  const canPlay = showPlayToggle && !reduced;

  useEffect(() => {
    if (!playing || !canPlay) return undefined;
    const id = setInterval(() => {
      setFrameKey((k) => PLAY_ORDER[(PLAY_ORDER.indexOf(k) + 1) % PLAY_ORDER.length] ?? 'setup');
    }, 1300);
    return () => clearInterval(id);
  }, [playing, canPlay]);

  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);

  if (!pose || !variant) {
    return <Text accessibilityRole="alert">Illustration unavailable for this exercise.</Text>;
  }

  const frame = pose.frames[frameKey];
  const j = frame.joints;
  const mistake = frameKey === 'mistake';
  const ink = mistake ? MISTAKE : INK;
  const caption = getFrameCaption(variant, frameKey);
  const vb = ILLUSTRATION_VIEWBOX;
  const step = (d: 1 | -1) => {
    setPlaying(false);
    setFrameKey((k) => FRAME_KEYS[(FRAME_KEYS.indexOf(k) + d + FRAME_KEYS.length) % FRAME_KEYS.length] ?? 'setup');
  };

  return (
    <View style={styles.wrap} testID={testID ?? 'movement-illustration'}>
      <View style={styles.badges}>
        <Text style={styles.badge} testID="illustration-camera">{pose.camera === 'side' ? 'Side view' : 'Front view'}</Text>
        <Text style={styles.badge}>{`${pose.posture[0]?.toUpperCase()}${pose.posture.slice(1)}`}</Text>
      </View>

      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${variant.name}. ${FRAME_LABELS[frameKey]} frame, ${pose.camera} view, ${pose.posture} posture. ${caption}`}
      >
        <Svg
          width={width}
          height={(width * vb.height) / vb.width}
          viewBox={`${vb.x} ${vb.y} ${vb.width} ${vb.height}`}
        >
          <Line x1={0} y1={ILLUSTRATION_GROUND_Y} x2={100} y2={ILLUSTRATION_GROUND_Y} stroke={FAR} strokeWidth={0.8} />
          {pose.props.map((s, i) => <ShapeEl key={`p${i}`} s={s} />)}
          {frame.shapes.map((s, i) => <ShapeEl key={`f${i}`} s={s} />)}
          {pose.band ? (
            <G>
              <Circle cx={pose.band[0]} cy={pose.band[1]} r={1.8} fill={ACCENT} />
              <Line x1={pose.band[0]} y1={pose.band[1]} x2={j.wrist[0]} y2={j.wrist[1]} stroke={ACCENT} strokeWidth={1.2} strokeDasharray="2 1.5" />
            </G>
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
          <Circle cx={j.head[0]} cy={j.head[1]} r={5.5} fill="#FFFFFF" stroke={ink} strokeWidth={2.4} />
          {pose.held && (
            <Rect x={j.wrist[0] - 3.5} y={j.wrist[1] - 2} width={7} height={4} rx={1} fill="#374151" />
          )}
          <Circle cx={pose.landmark.x} cy={pose.landmark.y} r={3.4} fill="none" stroke={ACCENT} strokeWidth={1.2} />
          {frame.arrows.map((a, i) => (
            <Path key={`a${i}`} d={arrowPath(a)} fill="none" stroke={ACCENT} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {mistake ? (
            <G>
              <Circle cx={90} cy={2} r={6} fill="#FEF3C7" stroke={MISTAKE} strokeWidth={1.4} />
              <SvgText x={90} y={5.4} fontSize={9} fontWeight="700" fill={MISTAKE} textAnchor="middle">✕</SvgText>
            </G>
          ) : null}
        </Svg>
      </View>

      <Text style={styles.landmark}>{`◎ ${pose.landmark.label} (stays fixed)`}</Text>

      <View accessibilityRole="tablist" style={styles.tabs}>
        {FRAME_KEYS.map((k) => {
          const selected = k === frameKey;
          return (
            <Pressable
              key={k}
              testID={`illustration-tab-${k}`}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${FRAME_LABELS[k]} frame`}
              onPress={() => {
                setPlaying(false);
                setFrameKey(k);
              }}
              style={[styles.tab, selected && styles.tabSelected]}
            >
              <Text style={[styles.tabText, selected && styles.tabTextSelected]}>
                {k === 'mistake' ? '✕ Mistake' : FRAME_LABELS[k]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.controls}>
        <Pressable testID="illustration-prev" accessibilityRole="button" accessibilityLabel="Previous frame" onPress={() => step(-1)} style={styles.btn}>
          <Text style={styles.btnText}>‹ Prev</Text>
        </Pressable>
        {canPlay ? (
          <Pressable
            testID="illustration-play"
            accessibilityRole="button"
            accessibilityLabel={playing ? 'Pause animation' : 'Play animation'}
            onPress={() => setPlaying((p) => !p)}
            style={styles.btn}
          >
            <Text style={styles.btnText}>{playing ? 'Pause' : 'Play'}</Text>
          </Pressable>
        ) : null}
        <Pressable testID="illustration-next" accessibilityRole="button" accessibilityLabel="Next frame" onPress={() => step(1)} style={styles.btn}>
          <Text style={styles.btnText}>Next ›</Text>
        </Pressable>
      </View>
      {reduced ? <Text style={styles.note}>Reduce motion is on. Step through frames manually.</Text> : null}

      <Text accessibilityLiveRegion="polite" style={[styles.caption, mistake && styles.captionMistake]} testID="illustration-caption">
        {caption}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8 },
  badges: { flexDirection: 'row', gap: 6, alignSelf: 'flex-start' },
  badge: {
    fontSize: 12,
    color: '#1F2937',
    backgroundColor: '#E5EEF7',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  landmark: { fontSize: 12, color: '#1765A3' },
  tabs: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' },
  tab: {
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#9CA3AF',
    backgroundColor: '#FFFFFF',
  },
  tabSelected: { backgroundColor: '#1F2937', borderColor: '#1F2937' },
  tabText: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  tabTextSelected: { color: '#FFFFFF' },
  controls: { flexDirection: 'row', gap: 10 },
  btn: {
    minHeight: 44,
    minWidth: 76,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#E5EEF7',
    paddingHorizontal: 12,
  },
  btnText: { fontSize: 14, fontWeight: '600', color: '#0F3F6B' },
  note: { fontSize: 12, color: '#4B5563' },
  caption: { fontSize: 14, color: '#111827', textAlign: 'center', paddingHorizontal: 8 },
  captionMistake: { color: MISTAKE },
});
