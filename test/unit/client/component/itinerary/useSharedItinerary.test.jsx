import { act, renderHook, waitFor } from '@testing-library/react';
import * as sharedItineraryApi from '../../../../../src/client/data/sharedItineraryApi';
import useSharedItinerary from '../../../../../src/client/component/itinerary/useSharedItinerary';

const firstId = '123e4567-e89b-42d3-a456-426614174000';
const secondId = '123e4567-e89b-42d3-a456-426614174001';
const options = { deployment: 'hsl', timeZone: 'Europe/Helsinki' };

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('useSharedItinerary', () => {
  let getShare;

  beforeEach(() => {
    getShare = vi.spyOn(sharedItineraryApi, 'getSharedItinerary');
  });

  it.each(['', '?journey=', '?journey=bad', `?journey=${firstId}&journey=${secondId}`])(
    'rejects an invalid or ambiguous query without requesting a share: %s',
    search => {
      const { result } = renderHook(() => useSharedItinerary(search, options));
      expect(result.current).toEqual({ status: 'error', code: 'invalid_id' });
      expect(getShare).not.toHaveBeenCalled();
    },
  );

  it('exposes loading and validated results for a valid identifier', async () => {
    const pending = deferred();
    getShare.mockReturnValue(pending.promise);
    const { result } = renderHook(() => useSharedItinerary(`?journey=${firstId}`, options));

    expect(result.current.status).toBe('loading');
    expect(getShare).toHaveBeenCalledWith(
      firstId,
      expect.objectContaining({ ...options, signal: expect.any(AbortSignal) }),
    );
    const envelope = { id: firstId };
    await act(async () => pending.resolve(envelope));
    expect(result.current).toMatchObject({ status: 'ready', envelope });
  });

  it('cancels previous requests and ignores their results after navigation', async () => {
    const first = deferred();
    const second = deferred();
    getShare.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result, rerender, unmount } = renderHook(
      ({ search }) => useSharedItinerary(search, options),
      { initialProps: { search: `?journey=${firstId}` } },
    );
    const firstSignal = getShare.mock.calls[0][1].signal;
    rerender({ search: `?journey=${secondId}` });
    expect(firstSignal.aborted).toBe(true);

    await act(async () => first.resolve({ id: firstId }));
    expect(result.current.status).toBe('loading');
    await act(async () => second.resolve({ id: secondId }));
    expect(result.current).toMatchObject({ status: 'ready', envelope: { id: secondId } });

    const secondSignal = getShare.mock.calls[1][1].signal;
    unmount();
    expect(secondSignal.aborted).toBe(true);
  });

  it('reports retrieval failures without reusing a previous result', async () => {
    const error = new Error('unavailable');
    getShare.mockRejectedValue(error);
    const { result } = renderHook(() => useSharedItinerary(`?journey=${firstId}`, options));

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe(error);
  });

  it('clears a loaded share when leaving and reloads it when returning', async () => {
    const next = deferred();
    getShare.mockResolvedValueOnce({ id: firstId }).mockReturnValueOnce(next.promise);
    const { result, rerender } = renderHook(
      ({ search }) => useSharedItinerary(search, options),
      { initialProps: { search: `?journey=${firstId}` } },
    );
    await waitFor(() => expect(result.current.status).toBe('ready'));

    rerender({ search: '' });
    expect(result.current).toEqual({ status: 'error', code: 'invalid_id' });
    rerender({ search: `?journey=${firstId}` });
    expect(result.current.status).toBe('loading');
    await act(async () => next.resolve({ id: firstId }));
    expect(result.current.status).toBe('ready');
    expect(getShare).toHaveBeenCalledTimes(2);
  });
});
