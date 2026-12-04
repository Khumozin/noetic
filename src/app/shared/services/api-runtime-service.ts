import { inject, InjectionToken, Service } from '@angular/core';
import { ApiEndpoint } from '../models/api.schema';
import {
  ApiCallResult,
  buildApiRequest,
  failedResult,
  serverMessage,
  Variables,
} from '../utils/api-call';

/** How long a call may take before it is given up on. */
export const API_TIMEOUT_MS = 15_000;

/** `fetch`, behind a token so tests (and anything else) can swap it. */
export const API_FETCH = new InjectionToken<typeof fetch>('API_FETCH', {
  providedIn: 'root',
  factory: () => (input, init) => globalThis.fetch(input, init),
});

/** The body as parsed JSON, or the raw text when it isn't JSON. */
function parseBody(text: string): unknown {
  if (!text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Sends a real request for an endpoint. It never throws: every outcome, from
 * a bad URL to a timeout to a 500, comes back as an `ApiCallResult` that says
 * what went wrong in words a builder user can act on.
 */
@Service()
export class ApiRuntimeService {
  private readonly _fetch = inject(API_FETCH);

  async call(
    api: ApiEndpoint,
    variables: Variables = {},
    timeoutMs = API_TIMEOUT_MS,
  ): Promise<ApiCallResult> {
    const request = buildApiRequest(api, variables);
    if (!request.ok) return failedResult(request.error);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await this._fetch(request.url, {
        ...request.init,
        signal: controller.signal,
      });
      const data = parseBody(await response.text());

      return {
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
        data,
        error: response.ok
          ? null
          : `${response.status} ${response.statusText}`.trim(),
        message: response.ok ? null : serverMessage(data),
        mock: false,
      };
    } catch (error) {
      if (controller.signal.aborted) {
        return failedResult(
          `The request timed out after ${Math.round(timeoutMs / 1000)} seconds.`,
        );
      }
      // fetch rejects with a TypeError for network failures and CORS blocks
      // alike, and deliberately says nothing more about which it was
      return failedResult(
        error instanceof TypeError
          ? 'The request could not be completed: the server could not be reached, or the browser blocked it (check the URL and that the server allows requests from this site).'
          : 'The request failed.',
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
