import { Platform } from 'react-native';

export type HapticKind =
  | 'selection'
  | 'light'
  | 'medium'
  | 'heavy'
  | 'success'
  | 'warning'
  | 'error';

let enabled = true;

export function setHapticsEnabled(value: boolean): void {
  enabled = value;
}

export function isHapticsSupported(): boolean {
  return Platform.OS !== 'web';
}

/** Fires a haptic on iOS/Android; resolves false (never throws) on web or on any failure. */
export async function triggerHaptic(kind: HapticKind): Promise<boolean> {
  if (!enabled || Platform.OS === 'web') return false;
  try {
    const Haptics = await import('expo-haptics');
    switch (kind) {
      case 'selection':
        await Haptics.selectionAsync();
        break;
      case 'light':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medium':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'heavy':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case 'success':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'warning':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case 'error':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
    }
    return true;
  } catch {
    return false;
  }
}

export const intervalTransitionHaptic = (): Promise<boolean> => triggerHaptic('medium');
export const countdownTickHaptic = (): Promise<boolean> => triggerHaptic('light');
export const sessionCompleteHaptic = (): Promise<boolean> => triggerHaptic('success');
