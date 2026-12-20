import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { CONTENT_MAX_WIDTH, useThemedStyles, type Theme } from '../../theme';

export interface ScreenProps {
  children: ReactNode;
  /** Sticky area under the scroll view (action bars). */
  footer?: ReactNode;
  /** Sticky area above the scroll view (progress headers). */
  header?: ReactNode;
  edges?: readonly Edge[];
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  background?: string;
  testID?: string;
}

/** Safe-area page shell with a centred, phone-width content column. */
export function Screen({
  children,
  footer,
  header,
  edges = ['top', 'left', 'right'],
  scroll = true,
  contentStyle,
  background,
  testID,
}: ScreenProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <SafeAreaView style={[styles.safe, background ? { backgroundColor: background } : null]} edges={edges}>
      {header}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          testID={testID}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, contentStyle]} testID={testID}>
          {children}
        </View>
      )}
      {footer}
    </SafeAreaView>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    content: {
      paddingHorizontal: t.space.xl,
      paddingTop: t.space.lg,
      paddingBottom: t.space.xxl + 8,
      gap: t.space.lg,
      maxWidth: CONTENT_MAX_WIDTH,
      width: '100%',
      alignSelf: 'center',
    },
    fill: { flex: 1 },
  });
