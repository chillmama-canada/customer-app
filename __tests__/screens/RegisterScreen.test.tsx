import { fireEvent, render, screen } from '@testing-library/react-native';
import { RegisterScreen } from '../../screens/RegisterScreen';
import { register, AuthApiError } from '../../services/authApi';
import { mockNavigation } from '../../test-utils';

jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ signIn: jest.fn() }) }));
jest.mock('../../services/authApi', () => {
  const actual = jest.requireActual('../../services/authApi');
  return { ...actual, register: jest.fn() };
});
const registerMock = register as jest.Mock;

async function fillForm(values: Partial<Record<'first' | 'last' | 'email' | 'password', string>>) {
  const v = { first: 'Mary', last: 'Van Der Berg', email: 'mary@example.com', password: 'Chillmama1!', ...values };
  await fireEvent.changeText(screen.getByTestId('register-first-name-input'), v.first);
  await fireEvent.changeText(screen.getByTestId('register-last-name-input'), v.last);
  await fireEvent.changeText(screen.getByTestId('register-email-input'), v.email);
  await fireEvent.changeText(screen.getByTestId('register-password-input'), v.password);
}

beforeEach(() => registerMock.mockReset());

describe('RegisterScreen', () => {
  it('requires every field before calling the API', async () => {
    const navigation = mockNavigation();
    await render(<RegisterScreen navigation={navigation} route={{ key: 'r', name: 'Register' } as any} />);
    await fillForm({ last: '' });
    await fireEvent.press(screen.getByTestId('register-submit-button'));
    expect(await screen.findByText(/Fill in your first name/)).toBeTruthy();
    expect(registerMock).not.toHaveBeenCalled();
  });

  it('blocks a weak password client-side', async () => {
    await render(<RegisterScreen navigation={mockNavigation()} route={{ key: 'r', name: 'Register' } as any} />);
    await fillForm({ password: 'password' });
    await fireEvent.press(screen.getByTestId('register-submit-button'));
    expect(await screen.findByText('Password must include an uppercase letter')).toBeTruthy();
    expect(registerMock).not.toHaveBeenCalled();
  });

  it('goes to the OTP screen on success', async () => {
    registerMock.mockResolvedValue({ email: 'mary@example.com', otpExpiresAt: 'later' });
    const navigation = mockNavigation();
    await render(<RegisterScreen navigation={navigation} route={{ key: 'r', name: 'Register' } as any} />);
    await fillForm({});
    await fireEvent.press(screen.getByTestId('register-submit-button'));
    await screen.findByTestId('register-submit-button');
    await new Promise((r) => setImmediate(r));
    expect(registerMock).toHaveBeenCalledWith({
      firstName: 'Mary',
      lastName: 'Van Der Berg',
      email: 'mary@example.com',
      password: 'Chillmama1!',
    });
    expect(navigation.navigate).toHaveBeenCalledWith('Otp', { email: 'mary@example.com', debugOtp: undefined });
  });

  it('shows the server error and stays on the form', async () => {
    registerMock.mockRejectedValue(new AuthApiError('An account with this email already exists'));
    const navigation = mockNavigation();
    await render(<RegisterScreen navigation={navigation} route={{ key: 'r', name: 'Register' } as any} />);
    await fillForm({});
    await fireEvent.press(screen.getByTestId('register-submit-button'));
    expect(await screen.findByText('An account with this email already exists')).toBeTruthy();
    expect(navigation.navigate).not.toHaveBeenCalled();
  });
});
