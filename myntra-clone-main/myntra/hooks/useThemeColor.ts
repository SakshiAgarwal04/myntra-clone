import { Colors, type ThemeColorKey } from '@/constants/Colors';
import { useAppTheme } from '@/context/ThemeContext';

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: ThemeColorKey
) {
  const { resolvedTheme, theme } = useAppTheme();
  const colorFromProps = props[resolvedTheme];

  if (colorFromProps) {
    return colorFromProps;
  }

  return theme[colorName] ?? Colors[resolvedTheme][colorName];
}
