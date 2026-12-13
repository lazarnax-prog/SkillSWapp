import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../theme';

const tints = ['#EDEDE6', '#E8EEF0', '#F0E9E3', '#E9EDE7', '#EFE8EF'];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function tintFor(name: string): string {
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  return tints[sum % tints.length];
}

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
  online?: boolean;
}

export function Avatar({ name, uri, size = 44, online }: AvatarProps) {
  return (
    <View style={{ width: size, height: size }}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <View
          style={[
            styles.fallback,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: tintFor(name),
            },
          ]}
        >
          <Text
            style={{
              fontFamily: fonts.semibold,
              fontSize: size * 0.34,
              color: colors.inkSoft,
              letterSpacing: 0.2,
            }}
          >
            {initials(name)}
          </Text>
        </View>
      )}
      {online ? (
        <View
          style={[
            styles.dot,
            { width: size * 0.26, height: size * 0.26, borderRadius: size * 0.13 },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    backgroundColor: colors.success,
    borderWidth: 2,
    borderColor: colors.surface,
  },
});
