import { act, renderHook } from '@testing-library/react';
import useItineraryMapFocus from '../../../../../src/client/component/itinerary/useItineraryMapFocus';

describe('useItineraryMapFocus', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('focuses points and legs while disabling tracking and moving the mobile sheet', () => {
    vi.useFakeTimers();
    const mobileRef = { current: { setBottomSheet: vi.fn() } };
    const map = {
      disableMapTracking: vi.fn(),
      forceRefresh: vi.fn(),
      map: { updateZoom: vi.fn() },
    };
    const { result } = renderHook(() => useItineraryMapFocus(mobileRef));
    act(() => result.current.setMWTRef(map));
    act(() => result.current.focusToPoint(60, 24));
    expect(result.current.mapState).toEqual({
      center: { lat: 60, lon: 24 },
      zoom: 18,
      bounds: null,
    });
    act(() =>
      result.current.focusToLeg({
        from: { lat: 60, lon: 24 },
        to: { lat: 61, lon: 25 },
        legGeometry: null,
      }),
    );
    expect(result.current.mapState.bounds).toEqual([
      [60, 24],
      [61, 25],
    ]);
    expect(mobileRef.current.setBottomSheet).toHaveBeenCalledTimes(2);
    expect(map.disableMapTracking).toHaveBeenCalledTimes(2);
    expect(map.forceRefresh).toHaveBeenCalledTimes(2);
    act(() => vi.runAllTimers());
    expect(map.map.updateZoom).toHaveBeenCalledOnce();
  });
});
