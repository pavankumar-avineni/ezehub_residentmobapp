import React from 'react';
import { Text, Platform } from 'react-native';

// Direct import of Ionicons glyph map
const glyphMap = require('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json');

/**
 * Custom Icon component that uses the natively embedded Ionicons font.
 * The font file is at android/app/src/main/assets/fonts/Ionicons.ttf
 * On Android, fontFamily must match the filename without extension.
 */
export default function Icon({ name, size = 24, color = '#000', style }) {
  const glyph = glyphMap[name];
  if (glyph === undefined || glyph === null) {
    return null;
  }

  const char = typeof glyph === 'number' ? String.fromCodePoint(glyph) : glyph;

  return (
    <Text
      selectable={false}
      allowFontScaling={false}
      style={[
        {
          fontSize: size,
          lineHeight: size + 4,
          height: size + 4,
          width: size,
          color,
          fontFamily: 'Ionicons',
          fontWeight: 'normal',
          fontStyle: 'normal',
          textAlign: 'center',
          textAlignVertical: 'center',
        },
        style,
      ]}
    >
      {char}
    </Text>
  );
}

Icon.glyphMap = glyphMap;
