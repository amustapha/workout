import type { ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONTENT_MAX_WIDTH, useThemedStyles, type Theme } from '../../theme';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  testID?: string;
}

/** Modal bottom sheet with a backdrop, grab handle and safe-area padding. Unmounts when closed. */
export function BottomSheet({ visible, onClose, children, testID }: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  if (!visible) return null;
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              paddingBottom: Math.max(insets.bottom, 0),
              paddingLeft: Math.max(insets.left, 0),
              paddingRight: Math.max(insets.right, 0),
            },
          ]}
          testID={testID}
        >
          <View style={styles.handle} />
          {children}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: t.colors.backdrop, justifyContent: 'flex-end' },
    sheet: {
      maxHeight: '92%',
      backgroundColor: t.colors.bg,
      borderTopLeftRadius: t.radii.xxl,
      borderTopRightRadius: t.radii.xxl,
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: 'center',
    },
    handle: {
      width: 44,
      height: 5,
      borderRadius: 3,
      backgroundColor: t.colors.borderStrong,
      alignSelf: 'center',
      marginTop: 10,
    },
  });
