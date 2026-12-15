import { fireEvent, render, screen } from '@testing-library/react-native';
import { AuthScreen } from '../../screens/AuthScreen';
import { mockNavigation } from '../../test-utils';

jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ signIn: jest.fn() }) }));

describe('AuthScreen (welcome)', () => {
  it('offers Google, Apple and Facebook sign-in up front', async () => {
    await render(<AuthScreen navigation={mockNavigation() as any} route={{ key: 'Auth', name: 'Auth' } as any} />);
    expect(screen.getByTestId('sso-google-button')).toBeTruthy();
    expect(screen.getByText('Continue with Google')).toBeTruthy();
    expect(screen.getByTestId('sso-apple-button')).toBeTruthy();
    expect(screen.getByTestId('sso-facebook-button')).toBeTruthy();
  });

  it('still offers email log in and sign up', async () => {
    const navigation = mockNavigation();
    await render(<AuthScreen navigation={navigation as any} route={{ key: 'Auth', name: 'Auth' } as any} />);
    await fireEvent.press(screen.getByText('Log in with email'));
    expect(navigation.navigate).toHaveBeenCalledWith('Login');
    await fireEvent.press(screen.getByText('Sign up with email'));
    expect(navigation.navigate).toHaveBeenCalledWith('Register');
  });
});
