import {
  friendlyErrorMessage,
  FALLBACK_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  SERVER_ERROR_MESSAGE,
  TIMEOUT_ERROR_MESSAGE,
  UNAVAILABLE_ERROR_MESSAGE,
} from '../../services/apiError';

const httpError = (status: number, data?: unknown) => ({ response: { status, data } });

describe('friendlyErrorMessage', () => {
  it('passes through a meaningful server message', () => {
    expect(friendlyErrorMessage(httpError(401, { success: false, error: 'Invalid email or password' }))).toBe(
      'Invalid email or password'
    );
  });

  it('hides a bare zod "Required" (app/backend contract mismatch)', () => {
    expect(friendlyErrorMessage(httpError(400, { success: false, error: 'Required' }))).toBe(FALLBACK_ERROR_MESSAGE);
  });

  it('explains a missing endpoint instead of a generic failure', () => {
    expect(friendlyErrorMessage(httpError(404, '<html>Not found</html>'))).toBe(UNAVAILABLE_ERROR_MESSAGE);
    expect(friendlyErrorMessage(httpError(405))).toBe(UNAVAILABLE_ERROR_MESSAGE);
  });

  it('reports server errors', () => {
    expect(friendlyErrorMessage(httpError(502))).toBe(SERVER_ERROR_MESSAGE);
  });

  it('reports no connection', () => {
    expect(friendlyErrorMessage({ code: 'ERR_NETWORK', request: {} })).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('reports timeouts', () => {
    expect(friendlyErrorMessage({ code: 'ECONNABORTED', request: {} })).toBe(TIMEOUT_ERROR_MESSAGE);
  });

  it('falls back for unknown shapes', () => {
    expect(friendlyErrorMessage(undefined)).toBe(FALLBACK_ERROR_MESSAGE);
    expect(friendlyErrorMessage(httpError(400))).toBe(FALLBACK_ERROR_MESSAGE);
  });
});
