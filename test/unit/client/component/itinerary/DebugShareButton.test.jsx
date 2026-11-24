import { act, fireEvent, screen } from '@testing-library/react';
import DebugShareButton from '../../../../../src/client/component/itinerary/DebugShareButton';
import * as sharedReader from '../../../../../src/client/component/itinerary/readSharedItinerary';
import * as sharedItineraryApi from '../../../../../src/client/data/sharedItineraryApi';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { mockMatch } from '../../../helpers/mock-router';
import createSnapshot from '../../../helpers/sharedItineraryFixture';

const itineraryRef = { __id: 'selected-itinerary', __fragments: {} };
const relayEnvironment = { lookup: vi.fn() };
const id = '123e4567-e89b-42d3-a456-426614174000';
const match = {
  ...mockMatch,
  params: {
    from: 'Origin::60.17,24.94',
    to: 'Destination::60.18,24.95',
  },
  location: {
    ...mockMatch.location,
    query: {
      time: '1767254400',
      arriveBy: 'true',
      intermediatePlaces: ['Stop**HSL:1234::60.175,24.945'],
    },
  },
};

function renderButton(customMatch = match) {
  return renderWithProviders(
    <DebugShareButton
      itineraryRef={itineraryRef}
      relayEnvironment={relayEnvironment}
      plan={{ searchDateTime: '2026-01-01T10:00:00+02:00' }}
    />,
    { match: customMatch },
  );
}

describe('debug itinerary sharing', () => {
  let reader;
  let createShare;

  beforeEach(() => {
    reader = vi.spyOn(sharedReader, 'default');
    createShare = vi.spyOn(sharedItineraryApi, 'createSharedItinerary');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('saves the selected Relay itinerary with planning inputs and blocks duplicate clicks', async () => {
    const snapshot = createSnapshot();
    reader.mockReturnValue({ ok: true, value: snapshot });
    let resolveShare;
    createShare.mockReturnValue(
      new Promise(resolve => {
        resolveShare = resolve;
      }),
    );
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: /save itinerary/i }));

    expect(reader).toHaveBeenCalledWith(
      relayEnvironment,
      itineraryRef,
      expect.objectContaining({
        from: { lat: 60.17, lon: 24.94, name: 'Origin' },
        to: { lat: 60.18, lon: 24.95, name: 'Destination' },
        via: [{ lat: 60.175, lon: 24.945, name: 'Stop', gtfsId: 'HSL:1234' }],
        arriveBy: true,
        timeZone: 'Europe/Helsinki',
        dateTime: '2026-01-01T10:00:00.000+02:00',
      }),
    );
    expect(createShare).toHaveBeenCalledExactlyOnceWith(snapshot, { timeZone: 'Europe/Helsinki' });
    expect(screen.getByRole('button', { name: /saving itinerary/i }).disabled).toBe(true);

    await act(async () => resolveShare({ id }));
    expect(screen.getByRole('status').textContent).toContain(`Share ID: ${id}`);
    expect(screen.getByRole('button', { name: /save itinerary/i }).disabled).toBe(false);
  });

  it('uses the plan search time when no explicit time is provided', () => {
    reader.mockReturnValue({ ok: false, error: 'invalid_snapshot' });
    renderButton({
      ...match,
      location: { ...match.location, query: {} },
    });

    fireEvent.click(screen.getByRole('button', { name: /save itinerary/i }));

    expect(reader).toHaveBeenCalledWith(
      relayEnvironment,
      itineraryRef,
      expect.objectContaining({
        dateTime: '2026-01-01T10:00:00.000+02:00',
        arriveBy: false,
        via: [],
      }),
    );
    expect(screen.getByRole('status').textContent).toContain('Error: invalid_snapshot');
    expect(createShare).not.toHaveBeenCalled();
  });

  it('shows API failures without retrying', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockRejectedValue({
      code: 'http',
      status: 503,
      serverCode: 'share_store_unavailable',
    });
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: /save itinerary/i }));

    expect((await screen.findByRole('status')).textContent).toContain('Error: share_store_unavailable');
    expect(createShare).toHaveBeenCalledTimes(1);
  });
});
