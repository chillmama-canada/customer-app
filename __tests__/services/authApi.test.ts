import { api } from '../../services/api';
import { AuthApiError, buildRegisterBody, login, register, verifyOtp } from '../../services/authApi';
import { NETWORK_ERROR_MESSAGE } from '../../services/apiError';

jest.mock('../../services/api', () => ({ api: { post: jest.fn(), get: jest.fn() } }));
const post = api.post as jest.Mock;

beforeEach(() => post.mockReset());

describe('buildRegisterBody', () => {
  it('sends both the legacy `name` and firstName/lastName', () => {
    // Production (2026-12-10) only accepts `name`; newer backend wants
    // firstName/lastName. Regression test for "cannot register" on device.
    expect(
      buildRegisterBody({ firstName: '  Mary ', lastName: 'Van Der Berg ', email: ' Mary@Example.COM ', password: 'Chillmama1!' })
    ).toEqual({
      name: 'Mary Van Der Berg',
      firstName: 'Mary',
      lastName: 'Van Der Berg',
      email: 'mary@example.com',
      password: 'Chillmama1!',
    });
  });
});

describe('register', () => {
  it('posts the compatible body and unwraps data', async () => {
    post.mockResolvedValue({ data: { success: true, data: { email: 'a@b.co', otpExpiresAt: 'x' } } });
    const result = await register({ firstName: 'A', lastName: 'B', email: 'a@b.co', password: 'Chillmama1!' });
    expect(post).toHaveBeenCalledWith(
      '/api/mobile/auth/register',
      expect.objectContaining({ name: 'A B', firstName: 'A', lastName: 'B' })
    );
    expect(result.email).toBe('a@b.co');
  });

  it('surfaces the server validation message', async () => {
    post.mockRejectedValue({ response: { status: 400, data: { success: false, error: 'Email already registered' } } });
    await expect(
      register({ firstName: 'A', lastName: 'B', email: 'a@b.co', password: 'Chillmama1!' })
    ).rejects.toEqual(new AuthApiError('Email already registered'));
  });

  it('says when the server cannot be reached', async () => {
    post.mockRejectedValue({ code: 'ERR_NETWORK', request: {} });
    await expect(
      register({ firstName: 'A', lastName: 'B', email: 'a@b.co', password: 'Chillmama1!' })
    ).rejects.toThrow(NETWORK_ERROR_MESSAGE);
  });
});

describe('login / verifyOtp', () => {
  it('returns tokens and customer from login', async () => {
    const data = { accessToken: 'a', refreshToken: 'r', customer: { id: '1', name: 'A B', email: 'a@b.co' } };
    post.mockResolvedValue({ data: { success: true, data } });
    await expect(login({ email: 'a@b.co', password: 'x' })).resolves.toEqual(data);
    expect(post).toHaveBeenCalledWith('/api/mobile/auth/login', { email: 'a@b.co', password: 'x' });
  });

  it('rejects a wrong OTP with the server message', async () => {
    post.mockRejectedValue({ response: { status: 400, data: { success: false, error: 'Invalid code' } } });
    await expect(verifyOtp({ email: 'a@b.co', otp: '000000' })).rejects.toThrow('Invalid code');
  });
});

describe('forgotPassword / resetPassword', () => {
  it('normalises the email and hits the documented endpoints', async () => {
    post.mockResolvedValue({ data: { success: true, data: { email: 'mary@example.com' } } });
    const { forgotPassword, resetPassword } = require('../../services/authApi');
    await forgotPassword({ email: ' Mary@Example.com ' });
    expect(post).toHaveBeenLastCalledWith('/api/mobile/auth/forgot-password', { email: 'mary@example.com' });
    await resetPassword({ email: 'MARY@example.com', otp: '123456', newPassword: 'Chillmama2!' });
    expect(post).toHaveBeenLastCalledWith('/api/mobile/auth/reset-password', {
      email: 'mary@example.com',
      otp: '123456',
      newPassword: 'Chillmama2!',
    });
  });
});

describe('oauthSignIn', () => {
  it('posts the provider token to /oauth', async () => {
    post.mockResolvedValue({ data: { success: true, data: { accessToken: 'a', refreshToken: 'r', customer: {}, isNewUser: false } } });
    const { oauthSignIn } = require('../../services/authApi');
    await oauthSignIn({ provider: 'google', idToken: 'tok', firstName: 'Mary' });
    expect(post).toHaveBeenLastCalledWith('/api/mobile/auth/oauth', { provider: 'google', idToken: 'tok', firstName: 'Mary' });
  });
});
