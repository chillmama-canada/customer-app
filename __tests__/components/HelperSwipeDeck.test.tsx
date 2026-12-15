import { fireEvent, render, screen } from '@testing-library/react-native';
import { HelperSwipeDeck } from '../../components/HelperSwipeDeck';
import type { HelperRecommendation } from '../../services/helpersApi';

jest.mock('../../components/HelperCard', () => {
  const { Text } = require('react-native');
  return { HelperCard: ({ helper }: { helper: { name: string } }) => <Text>{helper.name}</Text> };
});

// Reanimated's native worklets don't load under Jest: animations complete
// instantly, so a button press advances the deck straight away.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    Extrapolation: { CLAMP: 'clamp' },
    interpolate: () => 0,
    runOnJS: (fn: (...args: unknown[]) => void) => fn,
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: () => ({}),
    withSpring: (to: number) => to,
    withTiming: (to: number, _config: unknown, done?: (finished: boolean) => void) => {
      done?.(true);
      return to;
    },
  };
});

jest.mock('react-native-gesture-handler', () => {
  const pan: Record<string, () => unknown> = {};
  ['onUpdate', 'onEnd', 'onBegin', 'onStart', 'onFinalize', 'activeOffsetX', 'failOffsetY'].forEach((m) => {
    pan[m] = () => pan;
  });
  return {
    Gesture: { Pan: () => pan, Tap: () => pan, Race: () => pan, Exclusive: () => pan },
    GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  };
});

const helper = (id: string, name: string) => ({ id, name, serviceId: `s-${id}` }) as unknown as HelperRecommendation;

describe('HelperSwipeDeck — reconsidering skipped helpers', () => {
  it('offers the skipped helpers again once the deck runs out', async () => {
    await render(<HelperSwipeDeck helpers={[helper('1', 'Maria'), helper('2', 'Ana')]} onLike={jest.fn()} onViewDetail={jest.fn()} />);

    await fireEvent.press(screen.getByTestId('swipe-pass-button'));
    await fireEvent.press(screen.getByTestId('swipe-pass-button'));

    expect(await screen.findByText("That's everyone for now")).toBeTruthy();
    await fireEvent.press(screen.getByTestId('deck-reconsider'));
    expect(await screen.findByText('Maria')).toBeTruthy();
  });

  it("doesn't offer a review when nothing was skipped", async () => {
    await render(<HelperSwipeDeck helpers={[helper('1', 'Maria')]} onLike={jest.fn()} onViewDetail={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('swipe-like-button'));
    expect(await screen.findByText("That's everyone for now")).toBeTruthy();
    expect(screen.queryByTestId('deck-reconsider')).toBeNull();
  });
});
