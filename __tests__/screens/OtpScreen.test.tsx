import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { OtpScreen } from '../../screens/OtpScreen';
import { verifyOtp, AuthApiError } from '../../services/authApi';
import { saveTokens } from '../../services/tokenStorage';

const mockSignIn = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ signIn: mockSignIn }) }));
jest.mock('../../services/tokenStorage', () => ({ saveTokens: jest.fn(async () => {}) }));
jest.mock('../../services/authApi', () => {
  const actual = jest.requireActual('../../services/authApi');
  return { ...actual, verifyOtp: jest.fn(), resendOtp: jest.fn() };
});
const verifyMock = verifyOtp as jest.Mock;
const props = {
  navigation: { navigate: jest.fn(), goBack: jest.fn() } as any,
  route: { key: 'o', name: 'Otp', params: { email: 'mary@example.com' } } as any,
};

beforeEach(() => {
  verifyMock.mockReset();
  mockSignIn.mockReset();
});

describe('OtpScreen', () => {
  it('shows which email the code went to', async () => {
    await render(<OtpScreen {...props} />);
    expect(screen.getByText('mary@example.com')).toBeTruthy();
  });

  it('keeps only digits, max 6', async () => {
    await render(<OtpScreen {...props} />);
    await fireEvent.changeText(screen.getByTestId('otp-code-input'), '12a3-45678');
    expect(screen.getByTestId('otp-code-input').props.value).toBe('123456');
  });

  it('verifies, saves tokens and signs in', async () => {
    const customer = { id: '1', name: 'Mary B', email: 'mary@example.com' };
    verifyMock.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', customer });
    await render(<OtpScreen {...props} />);
    await fireEvent.changeText(screen.getByTestId('otp-code-input'), '123456');
    await fireEvent.press(screen.getByTestId('otp-verify-button'));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith(customer));
    expect(verifyMock).toHaveBeenCalledWith({ email: 'mary@example.com', otp: '123456' });
    expect(saveTokens).toHaveBeenCalledWith('a', 'r');
  });

  it('shows an invalid-code error', async () => {
    verifyMock.mockRejectedValue(new AuthApiError('Invalid or expired code'));
    await render(<OtpScreen {...props} />);
    await fireEvent.changeText(screen.getByTestId('otp-code-input'), '000000');
    await fireEvent.press(screen.getByTestId('otp-verify-button'));
    expect(await screen.findByText('Invalid or expired code')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });
});
