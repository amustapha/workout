import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Bottom safe-area clearance (e.g. Android 3-button nav) plus optional extra padding.
 * Never negative, and adds nothing when the inset is 0.
 */
export function useBottomInset(extra = 0): number {
  const insets = useSafeAreaInsets();
  return extra + Math.max(insets.bottom, 0);
}
