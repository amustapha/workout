import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** The native animation driver is unavailable on web; fall back to JS there. */
export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export const SPRING = { speed: 28, bounciness: 9 } as const;

/** Tracks the OS "reduce motion" setting. `override` wins when provided (tests). */
export function useReducedMotion(override?: boolean): boolean {
  const [system, setSystem] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) setSystem(v);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystem);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return override ?? system;
}
