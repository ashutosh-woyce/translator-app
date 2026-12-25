const { transformIgnorePatterns } = require('@react-native/jest-preset/jest-preset');

module.exports = {
  preset: '@react-native/jest-preset',
  resolver: '<rootDir>/testing/resolver.js',
  setupFiles: ['<rootDir>/jest.setup.js'],
  testPathIgnorePatterns: ['/node_modules/', '/.superpowers/'],
  // These libraries publish untranspiled ES modules.
  transformIgnorePatterns: transformIgnorePatterns.map(pattern =>
    pattern.replace('(?!', '(?!react-native-|@react-navigation/|'),
  ),
};
