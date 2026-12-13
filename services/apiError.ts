import type { AxiosError } from 'axios';

interface ApiErrorBody {
  success?: false;
  error?: string;
}

export const NETWORK_ERROR_MESSAGE = "Can't reach Chillmama right now. Check your internet connection and try again.";
export const TIMEOUT_ERROR_MESSAGE = 'Chillmama is taking too long to respond. Please try again.';
export const UNAVAILABLE_ERROR_MESSAGE = "This isn't available yet. We're working on it.";
export const SERVER_ERROR_MESSAGE = 'Something went wrong on our side. Please try again in a moment.';
export const FALLBACK_ERROR_MESSAGE = 'Something went wrong. Please try again.';

// Turns any axios failure into a message a customer can act on. The old
// behaviour collapsed "no internet", "server down", "endpoint not deployed"
// and "wrong password" into the same "Something went wrong", which made real
// device failures impossible to tell apart.
export function friendlyErrorMessage(err: unknown): string {
  const axiosError = err as AxiosError<ApiErrorBody> | undefined;
  if (!axiosError || typeof axiosError !== 'object') return FALLBACK_ERROR_MESSAGE;

  const response = axiosError.response;
  if (!response) {
    if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') return TIMEOUT_ERROR_MESSAGE;
    if (axiosError.code === 'ERR_NETWORK' || axiosError.request) return NETWORK_ERROR_MESSAGE;
    return FALLBACK_ERROR_MESSAGE;
  }

  const serverMessage = typeof response.data?.error === 'string' ? response.data.error.trim() : '';
  // A bare zod "Required" from the backend is meaningless to a customer —
  // it means the app and backend disagree on the request shape.
  if (serverMessage && serverMessage !== 'Required') return serverMessage;
  if (response.status === 404 || response.status === 405) return UNAVAILABLE_ERROR_MESSAGE;
  if (response.status >= 500) return SERVER_ERROR_MESSAGE;
  return FALLBACK_ERROR_MESSAGE;
}

export function logApiError(tag: string, path: string, err: unknown): void {
  const axiosError = err as AxiosError<ApiErrorBody>;
  console.error(`[${tag}]`, path, {
    code: axiosError?.code,
    message: axiosError?.message,
    status: axiosError?.response?.status,
    data: axiosError?.response?.data,
  });
}
