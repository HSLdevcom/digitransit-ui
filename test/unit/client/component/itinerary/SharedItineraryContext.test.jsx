import { act, render, screen, waitFor } from '@testing-library/react';
import PropTypes from 'prop-types';
import { useEffect } from 'react';
import * as sharedItineraryApi from '../../../../../src/client/data/sharedItineraryApi';
import {
  ItineraryLocationProvider,
  useDestination,
  useItineraryLocationActions,
  useOrigin,
  useViaPoints,
} from '../../../../../src/client/hooks/ItineraryLocationContext';
import {
  SharedItineraryProvider,
  useSharedItineraryState,
} from '../../../../../src/client/component/itinerary/SharedItineraryContext';
import { markViaPoints } from '../../../../../src/client/utils/legUtils';
import createSnapshot from '../../../helpers/sharedItineraryFixture';

const id = '123e4567-e89b-42d3-a456-426614174000';
const secondId = '123e4567-e89b-42d3-a456-426614174001';
const recipientLocations = {
  origin: { lat: 1, lon: 2, address: 'Home' },
  destination: { lat: 3, lon: 4, address: 'Work' },
  viaPoints: [{ lat: 5, lon: 6, address: 'School' }],
};

function StateOutput() {
  const { status } = useSharedItineraryState();
  const origin = useOrigin();
  const destination = useDestination();
  const viaPoints = useViaPoints();
  return (
    <output data-testid="shared-state">
      {JSON.stringify({ status, origin, destination, viaPoints })}
    </output>
  );
}

function SeedRecipientLocations() {
  const { setLocations } = useItineraryLocationActions();
  useEffect(() => setLocations(recipientLocations), [setLocations]);
  return null;
}

function Harness({ active, shareId = id }) {
  return (
    <ItineraryLocationProvider>
      <SeedRecipientLocations />
      {active ? (
        <SharedItineraryProvider
          search={`?journey=${shareId}`}
          deployment="hsl"
          timeZone="Europe/Helsinki"
        >
          <StateOutput />
        </SharedItineraryProvider>
      ) : (
        <StateOutput />
      )}
    </ItineraryLocationProvider>
  );
}

Harness.propTypes = { active: PropTypes.bool.isRequired, shareId: PropTypes.string };

function state() {
  return JSON.parse(screen.getByTestId('shared-state').textContent);
}

describe('shared itinerary location state', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hydrates snapshots and restores recipient locations on replacement and exit', async () => {
    let resolveFirst;
    let resolveSecond;
    vi.spyOn(sharedItineraryApi, 'getSharedItinerary')
      .mockReturnValueOnce(
        new Promise(resolve => {
          resolveFirst = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise(resolve => {
          resolveSecond = resolve;
        }),
      );
    const snapshot = createSnapshot();
    snapshot.via = [{ lat: 60.175, lon: 24.945, name: 'Library', gtfsId: 'HSL:via' }];
    const replacement = { ...snapshot, from: { lat: 61, lon: 25, name: 'New origin' } };
    const { rerender } = render(<Harness active={false} />);
    await waitFor(() => expect(state().origin).toEqual(recipientLocations.origin));
    rerender(<Harness active />);

    await act(async () => resolveFirst({ id, snapshot }));
    await waitFor(() =>
      expect(state().origin).toEqual({ lat: 60.17, lon: 24.94, address: 'Origin' }),
    );
    expect(state().viaPoints).toEqual([
      { lat: 60.175, lon: 24.945, address: 'Library', gtfsId: 'HSL:via' },
    ]);
    const stopCall = gtfsId => ({ stopLocation: { gtfsId } });
    const [leg] = markViaPoints(
      [{ from: {}, stopCalls: [stopCall('HSL:start'), stopCall('HSL:via'), stopCall('HSL:end')] }],
      state().viaPoints,
    );
    expect(leg.intermediatePlaces[0].isViaPoint).toBe(true);
    rerender(<Harness active shareId={secondId} />);
    await waitFor(() =>
      expect(state()).toMatchObject({ status: 'loading', ...recipientLocations }),
    );
    await act(async () => resolveSecond({ id: secondId, snapshot: replacement }));
    await waitFor(() =>
      expect(state().origin).toEqual({ lat: 61, lon: 25, address: 'New origin' }),
    );
    rerender(<Harness active={false} />);
    await waitFor(() => expect(state()).toMatchObject({ status: 'idle', ...recipientLocations }));
  });
});
