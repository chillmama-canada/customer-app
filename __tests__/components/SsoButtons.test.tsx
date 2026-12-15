import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SsoButtons } from '../../components/SsoButtons';
import { oauthSignIn, AuthApiError } from '../../services/authApi';
import { saveTokens } from '../../services/tokenStorage';
import { signInWithGoogle, GoogleSignInError } from '../../services/googleSignIn';

const mockSignIn = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ signIn: mockSignIn }) }));
jest.mock('../../services/tokenStorage', () => ({ saveTokens: jest.fn(async () => {}) }));
jest.mock('../../services/authApi', () => ({ ...jest.requireActual('../../services/authApi'), oauthSignIn: jest.fn() }));
jest.mock('../../services/googleSignIn', () => ({
  ...jest.requireActual('../../services/googleSignIn'),
  signInWithGoogle: jest.fn(),
}));

const google = signInWithGoogle as jest.Mock;
const oauth = oauthSignIn as jest.Mock;

beforeEach(() => {
  google.mockReset();
  oauth.mockReset();
  mockSignIn.mockReset();
  (saveTokens as jest.Mock).mockClear();
});

describe('SsoButtons — Google', () => {
  it('signs in with the verified Google token', async () => {
    const customer = { id: 'c1', name: 'Mary Chan', email: 'mary@gmail.com' };
    google.mockResolvedValue({ idToken: 'google-id-token', firstName: 'Mary', lastName: 'Chan' });
    oauth.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', customer, isNewUser: true });
    await render(<SsoButtons />);
    await fireEvent.press(screen.getByTestId('sso-google-button'));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith(customer));
    expect(oauth).toHaveBeenCalledWith({ provider: 'google', idToken: 'google-id-token', firstName: 'Mary', lastName: 'Chan' });
    expect(saveTokens).toHaveBeenCalledWith('a', 'r');
  });

  it('does nothing when the customer cancels the account picker', async () => {
    google.mockResolvedValue(null);
    await render(<SsoButtons />);
    await fireEvent.press(screen.getByTestId('sso-google-button'));
    await waitFor(() => expect(google).toHaveBeenCalled());
    expect(oauth).not.toHaveBeenCalled();
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(screen.queryByTestId('sso-error')).toBeNull();
  });

  it('shows a Google-side failure', async () => {
    google.mockRejectedValue(new GoogleSignInError('Google Play services is needed for Google sign-in on this phone.'));
    await render(<SsoButtons />);
    await fireEvent.press(screen.getByTestId('sso-google-button'));
    expect(await screen.findByText(/Google Play services is needed/)).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('shows the server refusal (e.g. not configured yet)', async () => {
    google.mockResolvedValue({ idToken: 't' });
    oauth.mockRejectedValue(new AuthApiError("Google sign-in isn't available yet."));
    await render(<SsoButtons />);
    await fireEvent.press(screen.getByTestId('sso-google-button'));
    expect(await screen.findByText("Google sign-in isn't available yet.")).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });
});

describe('SsoButtons — Apple / Facebook', () => {
  it('are shown as coming soon, with an inline note instead of signing in', async () => {
    await render(<SsoButtons />);
    expect(screen.getByText('Continue with Apple')).toBeTruthy();
    expect(screen.getByText('Continue with Facebook')).toBeTruthy();
    expect(screen.getAllByText('Soon')).toHaveLength(2);

    await fireEvent.press(screen.getByTestId('sso-apple-button'));
    expect(screen.getByTestId('sso-notice')).toHaveTextContent(/Apple sign-in is coming soon/);
    await fireEvent.press(screen.getByTestId('sso-facebook-button'));
    expect(screen.getByTestId('sso-notice')).toHaveTextContent(/Facebook sign-in is coming soon/);
    expect(google).not.toHaveBeenCalled();
    expect(oauth).not.toHaveBeenCalled();
  });
});
