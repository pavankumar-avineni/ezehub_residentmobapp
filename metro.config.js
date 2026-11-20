const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Ensure TTF/OTF fonts are handled as assets
config.resolver.assetExts = [...(config.resolver.assetExts || []), 'ttf', 'otf'];

module.exports = config;
