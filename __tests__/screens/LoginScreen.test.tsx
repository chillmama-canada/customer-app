import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LoginScreen } from '../../screens/LoginScreen';
import { login, AuthApiError } from '../../services/authApi';
import { saveTokens } from '../../services/tokenStorage';

const mockSignIn = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ signIn: mockSignIn }) }));
jest.mock('../../services/tokenStorage', () => ({ saveTokens: jest.fn(async () => {}) }));
jest.mock('../../services/authApi', () => {
  const actual = jest.requireActual('../../services/authApi');
  return { ...actual, login: jest.fn() };
});
const loginMock = login as jest.Mock;
const nav = { navigate: jest.fn(), replace: jest.fn() } as any;
const route = { key: 'l', name: 'Login' } as any;

beforeEach(() => {
  loginMock.mockReset();
  mockSignIn.mockReset();
});

describe('LoginScreen', () => {
  it('asks for email and password', async () => {
    await render(<LoginScreen navigation={nav} route={route} />);
    await fireEvent.press(screen.getByTestId('login-submit-button'));
    expect(await screen.findByText('Enter your email and password.')).toBeTruthy();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('stores tokens and signs in', async () => {
    const customer = { id: '1', name: 'Mary B', email: 'mary@example.com' };
    loginMock.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', customer });
    await render(<LoginScreen navigation={nav} route={route} />);
    await fireEvent.changeText(screen.getByTestId('login-email-input'), ' mary@example.com ');
    await fireEvent.changeText(screen.getByTestId('login-password-input'), 'Chillmama1!');
    await fireEvent.press(screen.getByTestId('login-submit-button'));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith(customer));
    expect(loginMock).toHaveBeenCalledWith({ email: 'mary@example.com', password: 'Chillmama1!' });
    expect(saveTokens).toHaveBeenCalledWith('a', 'r');
  });

  it('shows a wrong-password error', async () => {
    loginMock.mockRejectedValue(new AuthApiError('Invalid email or password'));
    await render(<LoginScreen navigation={nav} route={route} />);
    await fireEvent.changeText(screen.getByTestId('login-email-input'), 'mary@example.com');
    await fireEvent.changeText(screen.getByTestId('login-password-input'), 'nope');
    await fireEvent.press(screen.getByTestId('login-submit-button'));
    expect(await screen.findByText('Invalid email or password')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });
});

describe('LoginScreen forgot password link', () => {
  it('opens Forgot password with the typed email', async () => {
    const navigation = { navigate: jest.fn(), replace: jest.fn() } as any;
    await render(<LoginScreen navigation={navigation} route={route} />);
    await fireEvent.changeText(screen.getByTestId('login-email-input'), ' mary@example.com ');
    await fireEvent.press(screen.getByTestId('login-forgot-password'));
    expect(navigation.navigate).toHaveBeenCalledWith('ForgotPassword', { email: 'mary@example.com' });
  });
});
