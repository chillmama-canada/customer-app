import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ForgotPasswordScreen } from '../../screens/ForgotPasswordScreen';
import { forgotPassword, resetPassword, AuthApiError } from '../../services/authApi';
import { saveTokens } from '../../services/tokenStorage';

const mockSignIn = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ signIn: mockSignIn }) }));
jest.mock('../../services/tokenStorage', () => ({ saveTokens: jest.fn(async () => {}) }));
jest.mock('../../services/authApi', () => ({
  ...jest.requireActual('../../services/authApi'),
  forgotPassword: jest.fn(),
  resetPassword: jest.fn(),
}));
const forgotMock = forgotPassword as jest.Mock;
const resetMock = resetPassword as jest.Mock;
const navigation = { goBack: jest.fn(), navigate: jest.fn() } as any;
const route = (email?: string) => ({ key: 'f', name: 'ForgotPassword', params: email ? { email } : undefined }) as any;

async function goToResetStep() {
  forgotMock.mockResolvedValue({ email: 'mary@example.com' });
  await render(<ForgotPasswordScreen navigation={navigation} route={route('mary@example.com')} />);
  await fireEvent.press(screen.getByTestId('forgot-send-code-button'));
  await screen.findByTestId('forgot-code-input');
}

beforeEach(() => {
  forgotMock.mockReset();
  resetMock.mockReset();
  mockSignIn.mockReset();
});

describe('ForgotPasswordScreen', () => {
  it('prefills the email typed on the login screen', async () => {
    await render(<ForgotPasswordScreen navigation={navigation} route={route('mary@example.com')} />);
    expect(screen.getByTestId('forgot-email-input').props.value).toBe('mary@example.com');
  });

  it('rejects an invalid email without calling the API', async () => {
    await render(<ForgotPasswordScreen navigation={navigation} route={route()} />);
    await fireEvent.changeText(screen.getByTestId('forgot-email-input'), 'mary@');
    await fireEvent.press(screen.getByTestId('forgot-send-code-button'));
    expect(await screen.findByText('Enter the email address you registered with.')).toBeTruthy();
    expect(forgotMock).not.toHaveBeenCalled();
  });

  it('sends the code and moves to the reset step without revealing if the account exists', async () => {
    await goToResetStep();
    expect(forgotMock).toHaveBeenCalledWith({ email: 'mary@example.com' });
    expect(screen.getByText(/If an account exists for this email/)).toBeTruthy();
    expect(screen.getByText(/Resend code in \d+s/)).toBeTruthy();
  });

  it('validates the new password client-side', async () => {
    await goToResetStep();
    await fireEvent.changeText(screen.getByTestId('forgot-code-input'), '123456');
    await fireEvent.changeText(screen.getByTestId('forgot-new-password-input'), 'weakpass');
    await fireEvent.press(screen.getByTestId('forgot-reset-button'));
    expect(await screen.findByText('Password must include an uppercase letter')).toBeTruthy();
    expect(resetMock).not.toHaveBeenCalled();
  });

  it('resets the password and signs straight in', async () => {
    const customer = { id: '1', name: 'Mary B', email: 'mary@example.com' };
    resetMock.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', customer });
    await goToResetStep();
    await fireEvent.changeText(screen.getByTestId('forgot-code-input'), '12-34 56');
    await fireEvent.changeText(screen.getByTestId('forgot-new-password-input'), 'Chillmama2!');
    await fireEvent.press(screen.getByTestId('forgot-reset-button'));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith(customer));
    expect(resetMock).toHaveBeenCalledWith({ email: 'mary@example.com', otp: '123456', newPassword: 'Chillmama2!' });
    expect(saveTokens).toHaveBeenCalledWith('a', 'r');
  });

  it('shows a wrong/expired code error and stays on the form', async () => {
    resetMock.mockRejectedValue(new AuthApiError('Invalid or expired code'));
    await goToResetStep();
    await fireEvent.changeText(screen.getByTestId('forgot-code-input'), '000000');
    await fireEvent.changeText(screen.getByTestId('forgot-new-password-input'), 'Chillmama2!');
    await fireEvent.press(screen.getByTestId('forgot-reset-button'));
    expect(await screen.findByText('Invalid or expired code')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });
});
