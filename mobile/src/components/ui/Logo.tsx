import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radii } from '../../theme';
import { AppText } from './AppText';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  withText?: boolean;
  inverted?: boolean;
}

const markSizes = { sm: 28, md: 36, lg: 48 } as const;

export function Logo({ size = 'md', withText = true, inverted = false }: LogoProps) {
  const dimension = markSizes[size];
  return (
    <View style={styles.row}>
      <View
        style={[
          styles.mark,
          {
            width: dimension,
            height: dimension,
            borderRadius: dimension * 0.3,
            backgroundColor: inverted ? colors.surface : colors.ink,
          },
        ]}
      >
        <Ionicons
          name="swap-horizontal"
          size={dimension * 0.58}
          color={inverted ? colors.ink : colors.surface}
        />
      </View>
      {withText ? (
        <AppText
          style={{
            fontFamily: fonts.bold,
            fontSize: dimension * 0.55,
            letterSpacing: -0.9,
            color: inverted ? colors.surface : colors.ink,
          }}
        >
          skillswap
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { alignItems: 'center', justifyContent: 'center' },
});
