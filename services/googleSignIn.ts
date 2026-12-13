import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { GOOGLE_WEB_CLIENT_ID } from './config';

export interface GoogleCredential {
  idToken: string;
  firstName?: string;
  lastName?: string;
}

export class GoogleSignInError extends Error {}

let configured = false;

function ensureConfigured() {
  if (configured) return;
  // webClientId makes Google issue an ID token whose audience is our Web
  // client, which is what the backend verifies against.
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  configured = true;
}

// Opens Google's account picker. Returns null if the customer backs out,
// throws GoogleSignInError with a customer-friendly message otherwise.
export async function signInWithGoogle(): Promise<GoogleCredential | null> {
  ensureConfigured();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Sign out of the native Google session first so the account picker
    // always appears — otherwise a shared family phone silently reuses
    // whichever Google account signed in last.
    await GoogleSignin.signOut().catch(() => {});
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) return null;

    const { idToken, user } = response.data;
    if (!idToken) throw new GoogleSignInError("Google didn't return a sign-in token. Please try again.");
    return {
      idToken,
      firstName: user.givenName ?? undefined,
      lastName: user.familyName ?? undefined,
    };
  } catch (err) {
    if (err instanceof GoogleSignInError) throw err;
    if (isErrorWithCode(err)) {
      if (err.code === statusCodes.SIGN_IN_CANCELLED) return null;
      if (err.code === statusCodes.IN_PROGRESS) return null;
      if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new GoogleSignInError('Google Play services is needed for Google sign-in on this phone.');
      }
    }
    // e.g. DEVELOPER_ERROR (code 10): wrong client ID, package or SHA-1.
    console.error('[googleSignIn]', err);
    throw new GoogleSignInError("Google sign-in didn't work. Please try again, or use your email and password.");
  }
}
