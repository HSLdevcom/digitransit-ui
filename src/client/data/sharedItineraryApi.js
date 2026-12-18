import {
  isSharedItineraryId,
  isValidSharedItineraryCreation,
  isValidSharedItineraryEnvelope,
  SHARED_ITINERARY_VERSION,
  validateSharedItinerarySnapshot,
} from '../../shared/utils/sharedItinerary';

const API_PATH = '/api/shared-itineraries';

export class SharedItineraryApiError extends Error {
  constructor(code, { status, serverCode } = {}) {
    super(`Shared itinerary request failed: ${code}`);
    this.name = 'SharedItineraryApiError';
    this.code = code;
    this.status = status;
    this.serverCode = serverCode;
  }
}

async function request(path, options, expectedStatus) {
  let response;
  try {
    response = await fetch(path, options);
  } catch (error) {
    throw new SharedItineraryApiError(
      options.signal?.aborted || error?.name === 'AbortError' ? 'cancelled' : 'network',
    );
  }

  if (
    response.ok &&
    !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || '')
  ) {
    throw new SharedItineraryApiError('invalid_response');
  }

  let body;
  try {
    body = await response.json();
  } catch (error) {
    if (options.signal?.aborted || error?.name === 'AbortError') {
      throw new SharedItineraryApiError('cancelled');
    }
    if (!response.ok) {
      throw new SharedItineraryApiError('http', { status: response.status });
    }
    throw new SharedItineraryApiError('invalid_response');
  }

  if (!response.ok) {
    throw new SharedItineraryApiError('http', {
      status: response.status,
      serverCode: typeof body?.error?.code === 'string' ? body.error.code : undefined,
    });
  }
  if (response.status !== expectedStatus) {
    throw new SharedItineraryApiError('invalid_response');
  }
  return body;
}

/** Create one immutable share without retrying ambiguous failures. */
export async function createSharedItinerary(snapshot, { timeZone, signal } = {}) {
  const validation = validateSharedItinerarySnapshot(snapshot, { timeZone });
  if (!validation.ok) {
    throw new SharedItineraryApiError(validation.error);
  }
  const body = await request(
    API_PATH,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: SHARED_ITINERARY_VERSION, snapshot: validation.value }),
      signal,
    },
    201,
  );
  if (!isValidSharedItineraryCreation(body)) {
    throw new SharedItineraryApiError('invalid_response');
  }
  return body;
}

/** Retrieve and validate a share for the current deployment. */
export async function getSharedItinerary(id, { deployment, timeZone, signal } = {}) {
  if (!isSharedItineraryId(id)) {
    throw new SharedItineraryApiError('invalid_id');
  }
  const body = await request(
    `${API_PATH}/${id}`,
    { method: 'GET', cache: 'no-store', referrerPolicy: 'no-referrer', signal },
    200,
  );
  if (!isValidSharedItineraryEnvelope(body, { id, deployment, timeZone })) {
    throw new SharedItineraryApiError('invalid_response');
  }
  return body;
}
