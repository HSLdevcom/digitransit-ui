/* eslint-disable react/prop-types */
import { act, fireEvent, screen } from '@testing-library/react';
import polyline from 'polyline-encoded';
import useNavigatorSession from '../../../../../../src/client/component/itinerary/navigator/useNavigatorSession';
import * as IntroModule from '../../../../../../src/client/component/itinerary/navigator/navigatorintro/NavigatorIntroModal';
import * as NaviModule from '../../../../../../src/client/component/itinerary/navigator/NaviContainer';
import * as positionContext from '../../../../../../src/client/hooks/PositionContext';
import {
  getLatestNavigatorItinerary,
  setDialogState,
  setGeolocationState,
  setLatestNavigatorItinerary,
} from '../../../../../../src/client/utils/localStorage';
import { ItineraryContextProvider } from '../../../../../../src/client/component/itinerary/context/ItineraryContext';
import { renderWithProviders } from '../../../../helpers/mock-providers';
import { mockRelayEnvironment } from '../../../../helpers/mock-relay';
import createSnapshot from '../../../../helpers/sharedItineraryFixture';

const IntroStub = ({ onPrimaryClick, onClose }) => (
  <>
    <button type="button" onClick={onPrimaryClick}>
      Accept introduction
    </button>
    <button type="button" onClick={onClose}>
      Cancel introduction
    </button>
  </>
);
const NaviStub = ({ setNavigation, onEnd }) => (
  <>
    <p>Navigation active</p>
    <button type="button" onClick={() => setNavigation(false)}>
      Exit navigation
    </button>
    <button type="button" onClick={onEnd}>
      Finish journey
    </button>
  </>
);

describe('useNavigatorSession', () => {
  let itinerary;
  let mapFocus;
  let startLocationWatch;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T07:55:00Z'));
    itinerary = createSnapshot().itinerary;
    itinerary.legs[0].legGeometry = {
      points: polyline.encode([
        [60.17, 24.94],
        [60.18, 24.95],
      ]),
    };
    mapFocus = {
      setMapState: vi.fn(),
      navigateMap: vi.fn(),
      focusToLeg: vi.fn(),
      focusToPoint: vi.fn(),
      mwtRef: { current: undefined },
    };
    startLocationWatch = vi.fn();
    vi.spyOn(positionContext, 'usePositionActions').mockReturnValue({ startLocationWatch });
    vi.spyOn(IntroModule, 'default', 'get').mockReturnValue(IntroStub);
    vi.spyOn(NaviModule, 'default', 'get').mockReturnValue(NaviStub);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function renderSession({ relevant = false, clearIrrelevant = true } = {}) {
    function Session() {
      const { startNavigation, naviContent } = useNavigatorSession({
        mobileRef: { current: null },
        mapFocus,
        getNavigatorParams: () => ({ from: 'origin', to: 'destination', sharedItineraryId: 'id' }),
        isRelevant: () => relevant,
        clearIrrelevant,
        returnToItineraryOnEnd: true,
        relayEnvironment: mockRelayEnvironment,
        settings: { minTransferTime: 180 },
        mapLayerRef: { current: null },
      });
      return (
        <>
          <button type="button" onClick={() => startNavigation(itinerary)}>
            Start navigation
          </button>
          {naviContent}
        </>
      );
    }
    return renderWithProviders(
      <ItineraryContextProvider>
        <Session />
      </ItineraryContextProvider>,
    );
  }

  it('stores the journey only on start and requests permission only after accepting the intro', () => {
    renderSession();
    expect(getLatestNavigatorItinerary()).toEqual({});
    expect(startLocationWatch).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Start navigation' }));
    expect(screen.getByRole('button', { name: 'Accept introduction' })).not.toBeNull();
    expect(startLocationWatch).not.toHaveBeenCalled();
    expect(getLatestNavigatorItinerary().params).toMatchObject({
      from: 'origin',
      to: 'destination',
      sharedItineraryId: 'id',
      updatedAt: Date.now(),
    });

    setGeolocationState('prompt');
    fireEvent.click(screen.getByRole('button', { name: 'Accept introduction' }));
    expect(startLocationWatch).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByText('Navigation active')).toBeNull();
    setGeolocationState('granted');
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText('Navigation active')).not.toBeNull();
  });

  it('waits for permission when the introduction was already dismissed', () => {
    setDialogState('navi-intro');
    setGeolocationState('prompt');
    renderSession();
    fireEvent.click(screen.getByRole('button', { name: 'Start navigation' }));
    expect(startLocationWatch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Navigation active')).toBeNull();

    setGeolocationState('denied');
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText('Navigation active')).not.toBeNull();
  });

  it.each([true, false])('resumes only when the injected predicate matches: %s', relevant => {
    setDialogState('navi-intro');
    const saved = { itinerary, params: { sharedItineraryId: 'id' } };
    setLatestNavigatorItinerary(saved);
    renderSession({ relevant, clearIrrelevant: false });
    expect(!!screen.queryByText('Navigation active')).toBe(relevant);
    expect(getLatestNavigatorItinerary()).toEqual(saved);
    expect(startLocationWatch).not.toHaveBeenCalled();
  });

  it('retains the ordinary page cleanup for an irrelevant stored journey', () => {
    setLatestNavigatorItinerary({ itinerary, params: {} });
    renderSession();
    expect(getLatestNavigatorItinerary()).toEqual({});
  });

  it('cancels the intro without enabling geolocation', () => {
    renderSession();
    fireEvent.click(screen.getByRole('button', { name: 'Start navigation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel introduction' }));
    expect(getLatestNavigatorItinerary()).toEqual({});
    expect(startLocationWatch).not.toHaveBeenCalled();
    expect(mapFocus.navigateMap).toHaveBeenCalledTimes(1);
  });

  it.each(['Exit navigation', 'Finish journey'])('clears storage on %s', button => {
    setDialogState('navi-intro');
    setLatestNavigatorItinerary({ itinerary, params: {} });
    renderSession({ relevant: true });
    fireEvent.click(screen.getByRole('button', { name: button }));
    expect(getLatestNavigatorItinerary()).toEqual({});
    expect(screen.queryByText('Navigation active')).toBeNull();
    expect(mapFocus.setMapState).toHaveBeenCalledWith({
      center: undefined,
      zoom: undefined,
      bounds: undefined,
    });
  });
});
