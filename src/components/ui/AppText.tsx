import { Text, type TextProps } from 'react-native';
import { useTheme, type Palette, type TextVariant } from '../../theme';

type StringKeys<T> = { [K in keyof T]: T[K] extends string ? K : never }[keyof T];
export type ColorKey = StringKeys<Palette>;

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: ColorKey;
  align?: 'left' | 'center' | 'right';
}

export function AppText({ variant = 'body', color = 'text', align, style, ...rest }: AppTextProps) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[t.type[variant], { color: t.colors[color] }, align ? { textAlign: align } : null, style]}
    />
  );
}
