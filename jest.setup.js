// Native modules that have no JS implementation under Jest.

jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    getItemAsync: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key) => {
      store.delete(key);
    }),
    __reset: () => store.clear(),
  };
});

// lucide icons render through react-native-svg; a plain stub keeps component
// tests fast and independent of the SVG native module.
jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, name) => {
        if (name === '__esModule') return true;
        const Icon = (props) => React.createElement(View, { testID: `icon-${String(name)}`, ...props });
        Icon.displayName = String(name);
        return Icon;
      },
    }
  );
});

// The app logs raw API failures on purpose (diagnostics on real devices);
// keep test output readable.
jest.spyOn(console, 'error').mockImplementation(() => {});
jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// @expo/vector-icons pulls in expo-font/expo-asset native loaders.
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  const Icon = ({ name, ...props }) => React.createElement(Text, props, name);
  return new Proxy({ __esModule: true }, { get: (t, key) => (key in t ? t[key] : Icon) });
});
