const reactNative = require('@react-native/jest-preset/jest/resolver.js');
const reanimated = require('react-native-reanimated/jest/resolver.js');

/** Reanimated needs its web files under Jest; everything else resolves as React Native expects. */
module.exports = (request, options) =>
  reanimated(request, {
    ...options,
    defaultResolver: (path, inner) => reactNative(path, { ...inner, defaultResolver: options.defaultResolver }),
  });
