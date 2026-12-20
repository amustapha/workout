import Svg, { Circle, Path } from 'react-native-svg';

/**
 * Small stroke icon set drawn with react-native-svg so it renders identically on iOS, Android and web.
 * Paths are authored on a 24×24 grid.
 */
const PATHS = {
  play: ['M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z'],
  pause: ['M8 5v14', 'M16 5v14'],
  heart: ['M12 20.5s-7.5-4.6-9.6-9.3A5.4 5.4 0 0 1 12 6.1a5.4 5.4 0 0 1 9.6 5.1C19.5 15.9 12 20.5 12 20.5z'],
  check: ['M4.5 12.5l5 5L19.5 7'],
  chevronRight: ['M9 5l7 7-7 7'],
  chevronLeft: ['M15 5l-7 7 7 7'],
  chevronDown: ['M5 9l7 7 7-7'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  sun: ['M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z', 'M12 2.5v2', 'M12 19.5v2', 'M4.6 4.6l1.4 1.4', 'M18 18l1.4 1.4', 'M2.5 12h2', 'M19.5 12h2', 'M4.6 19.4L6 18', 'M18 6l1.4-1.4'],
  calendar: ['M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z', 'M4 10h16', 'M8.5 3v4', 'M15.5 3v4'],
  moves: ['M3 12h2.5', 'M18.5 12H21', 'M5.5 8v8', 'M18.5 8v8', 'M8 6.5v11', 'M16 6.5v11', 'M8 12h8'],
  swap: ['M7 7h12l-3.5-3.5', 'M17 17H5l3.5 3.5'],
  sparkle: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z', 'M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z'],
  timer: ['M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M12 9v4l2.5 2', 'M9.5 2.5h5'],
  chat: ['M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 21l1.3-4.4A8.5 8.5 0 1 1 20.5 12z'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  undo: ['M9 14L4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5', 'M12 7.6v.4'],
  alert: ['M12 3.5L2.5 20h19z', 'M12 10v4.5', 'M12 17.4v.3'],
  moon: ['M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z'],
  bolt: ['M13 2.5L4.5 14H12l-1 7.5L19.5 10H12z'],
  shield: ['M12 21s-7.5-3.2-7.5-9.5V5.5L12 3l7.5 2.5v6C19.5 17.8 12 21 12 21z', 'M8.8 12l2.3 2.3 4.3-4.6'],
  phone: ['M5 3.5h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.6 6.6l1.4-2.3 4.5 1.8V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2z'],
  walk: ['M13.5 5.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5z', 'M10 21l2.5-6.5L15 17v4', 'M7 12.5l2.5-4.5 4 1 2.5 3.5', 'M12.5 14.5l1-5.5'],
  stretch: ['M12 5.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5z', 'M4 9l8 1 8-1', 'M12 10v5', 'M12 15l-4 6', 'M12 15l4 6'],
  dumbbell: ['M6.5 7v10', 'M17.5 7v10', 'M3.5 9.5v5', 'M20.5 9.5v5', 'M6.5 12h11'],
  target: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z', 'M12 12.5v-1'],
  leaf: ['M5 19c0-8 5-14 15-14 0 10-6 15-14 15', 'M5 19l7-7'],
  scale: ['M4 20h16', 'M12 4v16', 'M6 8h12', 'M6 8l-3 6h6z', 'M18 8l-3 6h6z'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3.5 2'],
  search: ['M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20.5 20.5l-5-5'],
  bell: ['M6 9.5a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15.5 6 9.5z', 'M10 20.5a2.2 2.2 0 0 0 4 0'],
  restart: ['M4 4v5h5', 'M4.6 15a8 8 0 1 0 1.9-8.3L4 9'],
  breath: ['M3 9h10.5a2.5 2.5 0 1 0-2.5-2.5', 'M3 15h14.5a2.5 2.5 0 1 1-2.5 2.5', 'M3 12h17'],
  volumeOn: ['M11 5L6 9H3v6h3l5 4V5z', 'M15.5 8.5a5 5 0 0 1 0 7', 'M18.5 5.5a9 9 0 0 1 0 13'],
  volumeOff: ['M11 5L6 9H3v6h3l5 4V5z', 'M22 9l-6 6', 'M16 9l6 6'],
} as const;

export type IconName = keyof typeof PATHS;

const FILLED: ReadonlySet<IconName> = new Set<IconName>(['play']);

export interface IconProps {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
  /** Filled dot drawn under the stroke (used for status markers). */
  dot?: boolean;
}

export function Icon({ name, size = 22, color, strokeWidth = 2.2, dot }: IconProps) {
  const filled = FILLED.has(name);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {dot ? <Circle cx={12} cy={12} r={10} fill={color} opacity={0.15} /> : null}
      {PATHS[name].map((d) => (
        <Path
          key={d}
          d={d}
          fill={filled ? color : 'none'}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
