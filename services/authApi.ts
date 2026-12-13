import { api } from './api';
import { friendlyErrorMessage, logApiError } from './apiError';

export interface AuthCustomer {
  id: string;
  name: string;
  email: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  customer: AuthCustomer;
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface RegisterResult {
  email: string;
  otpExpiresAt: string;
  // Only present outside the backend's production environment — lets the
  // app self-test registration without a real email provider configured.
  debugOtp?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface VerifyOtpPayload {
  email: string;
  otp: string;
}

export interface ResendOtpPayload {
  email: string;
}

export interface ResendOtpResult {
  email: string;
  otpExpiresAt: string;
  debugOtp?: string;
}

export interface LogoutPayload {
  refreshToken: string;
}

interface ApiSuccessBody<T> {
  success: true;
  data: T;
  message?: string;
}

export class AuthApiError extends Error {}

async function post<T>(path: string, payload: unknown): Promise<T> {
  try {
    const response = await api.post<ApiSuccessBody<T>>(path, payload);
    return response.data.data;
  } catch (err) {
    // Logged raw so a real-device failure is diagnosable from logcat/Metro.
    logApiError('authApi', path, err);
    const message = friendlyErrorMessage(err);
    throw new AuthApiError(message);
  }
}

// Step 1 of registration — creates a pending registration and emails a
// 6-digit OTP. No account exists yet, so this doesn't return tokens.
// `name` is sent alongside firstName/lastName on purpose: the production
// backend (as of 2026-12-10) still runs the older contract that only accepts
// `name`, while the current webapp code takes firstName/lastName. Sending
// both works against either version (zod strips unknown keys). Drop `name`
// once production runs the firstName/lastName contract.
export function buildRegisterBody(payload: RegisterPayload) {
  const firstName = payload.firstName.trim();
  const lastName = payload.lastName.trim();
  return {
    name: `${firstName} ${lastName}`,
    firstName,
    lastName,
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
  };
}

export function register(payload: RegisterPayload): Promise<RegisterResult> {
  return post<RegisterResult>('/api/mobile/auth/register', buildRegisterBody(payload));
}

// Step 2 — confirming the OTP is what actually creates the account.
export function verifyOtp(payload: VerifyOtpPayload): Promise<AuthResult> {
  return post<AuthResult>('/api/mobile/auth/verify-otp', payload);
}

export function resendOtp(payload: ResendOtpPayload): Promise<ResendOtpResult> {
  return post<ResendOtpResult>('/api/mobile/auth/resend-otp', payload);
}

export function login(payload: LoginPayload): Promise<AuthResult> {
  return post<AuthResult>('/api/mobile/auth/login', payload);
}

// Always succeeds server-side, even for an already-revoked/unknown token.
export function logout(payload: LogoutPayload): Promise<null> {
  return post<null>('/api/mobile/auth/logout', payload);
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  newPassword: string;
}

// Forgot password, step 1: emails a 6-digit reset code. The backend answers
// the same way whether or not the email has an account, so this never
// reveals who is registered. Contract: WEBAPP-CHANGES-NEEDED.md.
export function forgotPassword(payload: ForgotPasswordPayload): Promise<{ email: string }> {
  return post<{ email: string }>('/api/mobile/auth/forgot-password', {
    email: payload.email.trim().toLowerCase(),
  });
}

// Step 2: code + new password. Returns a fresh session so the customer lands
// signed in, the same way OTP verification does after registration.
export function resetPassword(payload: ResetPasswordPayload): Promise<AuthResult> {
  return post<AuthResult>('/api/mobile/auth/reset-password', {
    email: payload.email.trim().toLowerCase(),
    otp: payload.otp,
    newPassword: payload.newPassword,
  });
}

export type OAuthProvider = 'google' | 'apple' | 'facebook';

export interface OAuthPayload {
  provider: OAuthProvider;
  idToken?: string;
  accessToken?: string;
  firstName?: string;
  lastName?: string;
}

export interface OAuthResult extends AuthResult {
  isNewUser: boolean;
}

// Social sign-in: the backend verifies the provider token itself, then signs
// in, links or creates the account (POST /api/mobile/auth/oauth).
export function oauthSignIn(payload: OAuthPayload): Promise<OAuthResult> {
  return post<OAuthResult>('/api/mobile/auth/oauth', payload);
}
