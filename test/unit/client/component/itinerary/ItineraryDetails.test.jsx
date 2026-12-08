import { ReactRelayContext } from 'react-relay';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { createTestConfig } from '../../../helpers/mock-context';
import createSnapshot from '../../../helpers/sharedItineraryFixture';
import ItineraryDetails from '../../../../../src/client/component/itinerary/ItineraryDetails';
import ItineraryDetailsPresentation from '../../../../../src/client/component/itinerary/ItineraryDetailsPresentation';
import { ItineraryLiveDataProvider } from '../../../../../src/client/component/itinerary/ItineraryLiveDataContext';
import dt2831 from '../../../test-data/dt2831';

const itinerary = {
  ...dt2831,
  start: new Date(dt2831.startTime).toISOString(),
  end: new Date(dt2831.endTime).toISOString(),
  legs: dt2831.legs.map(leg => ({
    ...leg,
    start: { scheduledTime: new Date(leg.startTime).toISOString() },
    end: { scheduledTime: new Date(leg.endTime).toISOString() },
    route: leg.route && {
      ...leg.route,
      agency: leg.route.agency && {
        ...leg.route.agency,
        name: 'Helsingin seudun liikenne',
        url: 'https://www.hsl.fi',
      },
    },
    agency: leg.route?.agency && {
      ...leg.route.agency,
      name: 'Helsingin seudun liikenne',
      url: 'https://www.hsl.fi',
    },
  })),
};

const props = {
  itinerary,
  focusToPoint: () => {},
  focusToLeg: () => {},
  openSettings: () => {},
  showCanceledLegsBanner: false,
  plan: { date: 19700101 },
  isMobile: false,
  currentTime: 0,
  lang: 'fi',
  tabIndex: 0,
};

describe('<ItineraryDetails />', () => {
  it('should render the container div', () => {
    const { container } = renderWithProviders(<ItineraryDetails {...props} />);
    expect(container.querySelector('.itinerary-tab')).not.toBeNull();
  });

  it.each([
    [false, true, false],
    [true, false, false],
    [true, true, true],
  ])('shows sharing only for an enabled, selected itinerary', (enabled, selected, visible) => {
    const config = createTestConfig({ itinerarySharingEnabled: enabled });
    const { queryByRole } = renderWithProviders(
      <ItineraryDetails {...props} isSelected={selected} />,
      { config },
    );
    expect(queryByRole('button', { name: 'Share journey' }) !== null).toBe(visible);
  });

  it('renders sharing and Print immediately below emissions, outside the legs', () => {
    const config = createTestConfig({
      itinerarySharingEnabled: true,
      showCO2InItinerarySummary: true,
    });
    const { container, getByRole } = renderWithProviders(
      <ItineraryDetails
        {...props}
        itinerary={{ ...itinerary, emissionsPerPerson: { co2: 100 } }}
      />,
      { config },
    );
    const actions = container.querySelector('.itinerary-co2-comparison').nextElementSibling;

    expect(actions.contains(getByRole('button', { name: 'Share journey' }))).toBe(true);
    expect(actions.contains(getByRole('button', { name: 'Print' }))).toBe(true);
    expect(container.querySelector('.itinerary-list-container').contains(actions)).toBe(false);
  });

  it('keeps feedback and linked agency information in the ordinary planner', () => {
    const config = createTestConfig({
      personalization: true,
      defaultSettings: { personalization: true },
      agency: { show: true },
    });
    const { container } = renderWithProviders(
      <ItineraryDetails {...props} feedback giveFeedback={() => {}} />,
      { config },
    );

    expect(container.querySelector('.feedback-panel')).not.toBeNull();
    expect(container.querySelector('.itinerary-leg-agency a')?.getAttribute('href')).toBe(
      'https://www.hsl.fi',
    );
  });

  it('shows feedback and StartNavi only when passed by the caller', () => {
    const presentationProps = {
      ...props,
      itinerary,
      itineraryIndex: 1,
      shouldShowDisclaimer: false,
      recommended: false,
      feedback: false,
      giveFeedback: () => {},
      startNavigation: () => {},
      shouldShowFeedback: true,
    };
    const { container, rerender } = renderWithProviders(
      <>
        <h1>Itinerary</h1>
        <ItineraryDetailsPresentation {...presentationProps} />
      </>,
    );

    expect(container.querySelector('.feedback-panel')).not.toBeNull();
    expect(container.querySelector('.navi-start-container')).not.toBeNull();

    rerender(
      <>
        <h1>Itinerary</h1>
        <ItineraryDetailsPresentation
          {...presentationProps}
          shouldShowFeedback={false}
          startNavigation={undefined}
        />
      </>,
    );
    expect(container.querySelector('.feedback-panel')).toBeNull();
    expect(container.querySelector('.navi-start-container')).toBeNull();
  });

  it('uses the active language for replacement bus notifications', () => {
    const legs = itinerary.legs.map((leg, index) =>
      index === 1 ? { ...leg, trip: { ...leg.trip, submode: [714] } } : leg,
    );
    const config = createTestConfig({
      replacementBusNotification: {
        content: { fi: ['Finnish notification'], en: ['English notification'] },
      },
    });
    const { getByText, queryByText } = renderWithProviders(
      <>
        <h1>Itinerary</h1>
        <h2>Journey details</h2>
        <ItineraryDetails {...props} itinerary={{ ...itinerary, legs }} hideTitle />
      </>,
      { config, locale: 'en' },
    );
    expect(getByText('English notification')).not.toBeNull();
    expect(queryByText('Finnish notification')).toBeNull();
  });

  it('renders plain itinerary data without a Relay environment', () => {
    const snapshot = JSON.parse(JSON.stringify(createSnapshot()));
    const { container, getByRole, queryByRole } = renderWithProviders(
      <ReactRelayContext.Provider value={null}>
        <ItineraryLiveDataProvider live={false}>
          <ItineraryDetailsPresentation
            itinerary={snapshot.itinerary}
            focusToPoint={props.focusToPoint}
            focusToLeg={props.focusToLeg}
            isMobile={false}
            tabIndex={0}
            openSettings={props.openSettings}
            itineraryIndex={2}
            shouldShowDisclaimer={false}
            viaPoints={snapshot.via}
          />
        </ItineraryLiveDataProvider>
      </ReactRelayContext.Provider>,
    );

    expect(container.textContent).toContain('Origin');
    expect(container.textContent).toContain('Destination');
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.querySelector('.itinerary-profile-container button')).toBeNull();
    expect(getByRole('button', { name: 'Print' })).not.toBeNull();
    expect(queryByRole('button', { name: 'Share journey' })).toBeNull();
  });

  it('hides fares and feedback but keeps stored agency information in a shared itinerary', () => {
    const snapshot = createSnapshot();
    const stop = (id, name, lat) => ({ gtfsId: `HSL:${id}`, name, lat, lon: 24.94, zoneId: 'A' });
    const boardingStop = stop('1', 'Boarding stop', 60.17);
    const alightingStop = stop('2', 'Alighting stop', 60.18);
    const place = s => ({ lat: s.lat, lon: s.lon, name: s.name, stop: s });
    snapshot.itinerary.legs = [
      {
        ...snapshot.itinerary.legs[0],
        mode: 'BUS',
        transitLeg: true,
        from: place(boardingStop),
        to: place(alightingStop),
        duration: 600,
        distance: 2000,
        legGeometry: { points: '??' },
        serviceDate: '20260101',
        route: {
          gtfsId: 'HSL:42',
          shortName: '42',
          mode: 'BUS',
          type: 3,
          agency: { gtfsId: 'HSL:HSL', name: 'Test agency' },
        },
        trip: { gtfsId: 'HSL:trip', tripHeadsign: 'Destination', pattern: { code: 'pattern' } },
        agency: { name: 'Test agency', url: 'https://example.com' },
        intermediatePlaces: [],
        fareProducts: [],
        fare: { isUnknown: true },
      },
    ];
    const config = createTestConfig({
      personalization: true,
      defaultSettings: { personalization: true },
      showTicketInformation: true,
      showTicketLinkOnlyWhenTesting: false,
      availableTickets: { HSL: {} },
      feedIds: ['HSL'],
      agency: { show: true },
    });

    const { container } = renderWithProviders(
      <ReactRelayContext.Provider value={null}>
        <ItineraryLiveDataProvider live={false}>
          <ItineraryDetailsPresentation
            itinerary={snapshot.itinerary}
            focusToPoint={props.focusToPoint}
            focusToLeg={props.focusToLeg}
            isMobile={false}
            tabIndex={0}
            openSettings={props.openSettings}
            itineraryIndex={2}
            shouldShowDisclaimer={false}
            viaPoints={snapshot.via}
            feedback
            giveFeedback={() => {}}
          />
        </ItineraryLiveDataProvider>
      </ReactRelayContext.Provider>,
      { config },
    );

    expect(container.querySelector('.feedback-panel')).toBeNull();
    expect(container.querySelector('.itinerary-ticket-information')).toBeNull();
    expect(container.querySelector('.unknown-fare-disclaimer__leg')).toBeNull();
    expect(container.querySelector('.itinerary-ticket-information-purchase')).toBeNull();
    expect(container.querySelector('.itinerary-leg-agency a')?.getAttribute('href')).toBe(
      'https://example.com',
    );
    expect(container.textContent).toContain('Test agency');
  });

  it('has no accessibility violations', async () => {
    renderWithProviders(<ItineraryDetails {...props} />);
    await expect(document.body).toHaveNoA11yViolations();
  });
});
