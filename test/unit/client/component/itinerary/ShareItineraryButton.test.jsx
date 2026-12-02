import { act, fireEvent, screen } from '@testing-library/react';
import { ReactRelayContext } from 'react-relay';
import ShareItineraryButton from '../../../../../src/client/component/itinerary/ShareItineraryButton';
import * as sharedReader from '../../../../../src/client/component/itinerary/readSharedItinerary';
import * as sharedItineraryApi from '../../../../../src/client/data/sharedItineraryApi';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { mockMatch, mockRouter } from '../../../helpers/mock-router';
import createSnapshot from '../../../helpers/sharedItineraryFixture';

const itineraryRef = { __id: 'selected-itinerary', __fragments: {} };
const relayEnvironment = { lookup: vi.fn() };
const id = '123e4567-e89b-42d3-a456-426614174000';
const match = {
  ...mockMatch,
  params: { from: 'Origin::60.17,24.94', to: 'Destination::60.18,24.95' },
  location: {
    ...mockMatch.location,
    search: '?time=1767254400',
    query: {
      time: '1767254400',
      arriveBy: 'true',
      intermediatePlaces: ['Stop**HSL:1234::60.175,24.945'],
    },
  },
};

function renderButton(customMatch = match) {
  return renderWithProviders(
    <ReactRelayContext.Provider value={{ environment: relayEnvironment, variables: {} }}>
      <ShareItineraryButton
        itineraryRef={itineraryRef}
        plan={{ searchDateTime: '2026-01-01T10:00:00+02:00' }}
      />
    </ReactRelayContext.Provider>,
    { match: customMatch, router: { ...mockRouter, createHref: () => '/en/share' } },
  );
}

describe('itinerary sharing controls', () => {
  let reader;
  let createShare;

  beforeEach(() => {
    reader = vi.spyOn(sharedReader, 'default');
    createShare = vi.spyOn(sharedItineraryApi, 'createSharedItinerary');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('creates one share with the selected inputs and a localized URL', async () => {
    const snapshot = createSnapshot();
    reader.mockReturnValue({ ok: true, value: snapshot });
    let resolveShare;
    createShare.mockReturnValue(
      new Promise(resolve => {
        resolveShare = resolve;
      }),
    );
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: 'Create share link' }));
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
    expect(createShare).toHaveBeenCalledExactlyOnceWith(
      snapshot,
      expect.objectContaining({ timeZone: 'Europe/Helsinki', signal: expect.any(AbortSignal) }),
    );
    expect(screen.queryByRole('button', { name: 'Create share link' })).toBeNull();

    await act(async () => resolveShare({ id }));
    const url = new URL(screen.getByRole('textbox', { name: 'Shared itinerary link' }).value);
    expect(url.pathname).toBe('/en/share');
    expect(url.searchParams.get('journey')).toBe(id);
    expect(url.searchParams.has('locale')).toBe(false);
  });

  it('keeps the link selectable when copying fails', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockResolvedValue({ id });
    const writeText = vi.fn().mockRejectedValueOnce(new Error('permission denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: 'Create share link' }));
    const input = await screen.findByRole('textbox', { name: 'Shared itinerary link' });
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Could not copy the link');
    expect(input.value).toContain(id);
    writeText.mockResolvedValueOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    expect((await screen.findByRole('status')).textContent).toContain('Link copied.');
  });

  it('aborts pending creation on unmount', () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockReturnValue(new Promise(() => {}));
    const { unmount } = renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Create share link' }));
    const { signal } = createShare.mock.calls[0][1];
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it('uses the plan time and reports invalid snapshots', () => {
    reader.mockReturnValue({ ok: false, error: 'invalid_snapshot' });
    renderButton({ ...match, location: { ...match.location, query: {} } });
    fireEvent.click(screen.getByRole('button', { name: 'Create share link' }));
    expect(reader).toHaveBeenCalledWith(
      relayEnvironment,
      itineraryRef,
      expect.objectContaining({
        dateTime: '2026-01-01T10:00:00.000+02:00',
        arriveBy: false,
        via: [],
      }),
    );
    expect(screen.getByRole('alert').textContent).toContain('This itinerary cannot be shared.');
    expect(createShare).not.toHaveBeenCalled();
  });

  it('reports service failures without retrying automatically', async () => {
    reader.mockReturnValue({ ok: true, value: createSnapshot() });
    createShare.mockRejectedValue({ status: 503 });
    renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Create share link' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The shared itinerary service is temporarily unavailable.',
    );
    expect(createShare).toHaveBeenCalledTimes(1);
  });
});
