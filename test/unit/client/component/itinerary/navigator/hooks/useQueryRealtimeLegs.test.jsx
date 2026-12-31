import { renderHook } from '@testing-library/react';
import useQueryRealtimeLegs from '../../../../../../../src/client/component/itinerary/navigator/hooks/useQueryRealtimeLegs';
import { relayMock, mockRelayEnvironment } from '../../../../../helpers/mock-relay';

describe('useQueryRealtimeLegs', () => {
  it('keeps refreshing available legs when another saved leg id has expired', async () => {
    const now = Date.parse('2026-01-01T08:00:00Z');
    const futureEnd = { scheduledTime: '2026-01-01T08:10:00Z' };
    const liveLeg = { legId: 'available', realtimeState: 'UPDATED' };
    relayMock.fetch('LegQuery', ({ id }) => ({ leg: id === 'expired' ? null : liveLeg }));
    const { result } = renderHook(() => useQueryRealtimeLegs(mockRelayEnvironment));

    const refreshed = await result.current(
      [
        { transitLeg: true, legId: 'expired', end: futureEnd },
        { transitLeg: true, legId: 'available', end: futureEnd },
        { transitLeg: true, legId: null, end: futureEnd },
        { transitLeg: false, legId: 'walking', end: futureEnd },
      ],
      now,
    );

    expect(refreshed).toEqual({ available: liveLeg });
    expect(relayMock.fetchCalls.map(call => call.variables.id)).toEqual(['expired', 'available']);
  });
});
