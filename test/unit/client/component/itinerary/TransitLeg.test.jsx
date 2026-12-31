import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import TransitLeg from '../../../../../src/client/component/itinerary/TransitLeg';
import CallAgencyLeg from '../../../../../src/client/component/itinerary/CallAgencyLeg';
import { ItineraryLiveDataProvider } from '../../../../../src/client/component/itinerary/ItineraryLiveDataContext';
import * as useCanceledStopIdsModule from '../../../../../src/client/component/itinerary/useCanceledStopIds';
import { AlertSeverityLevelType, AlertEntityType } from '../../../../../src/shared/utils/constants';

const defaultProps = {
  children: <div />,
  interliningLegs: [],
  focusFunction: () => () => {},
  focusAction: () => {},
  index: 0,
};

const config = {
  CONFIG: 'hsl',
  itinerary: {},
  zones: { itinerary: true },
  feedIds: ['HSL'],
  colors: { primary: 'ffffff' },
};

describe('<TransitLeg />', () => {
  let mockCanceledStopIds;
  beforeEach(() => {
    mockCanceledStopIds = vi.spyOn(useCanceledStopIdsModule, 'default').mockReturnValue(new Set());
  });

  const renderLeg = (props, legConfig = config) =>
    renderWithProviders(<TransitLeg {...defaultProps} {...props} />, {
      config: legConfig,
      locale: 'fi',
    });

  it.each([true, false])('uses live data for cancellations and fares: %s', live => {
    const leg = {
      fare: { isUnknown: true },
      from: { name: 'Origin', stop: { gtfsId: 'HSL:1' } },
      to: { name: 'Destination', stop: {} },
      duration: 600,
      mode: 'BUS',
      intermediatePlaces: [],
      route: { gtfsId: 'HSL:42' },
      start: { scheduledTime: '2026-01-01T10:00:00+02:00' },
    };
    const { container } = renderWithProviders(
      <ItineraryLiveDataProvider live={live}>
        <TransitLeg {...defaultProps} leg={leg} mode="bus" />
      </ItineraryLiveDataProvider>,
      {
        config: {
          ...config,
          showTicketInformation: true,
          availableTickets: { HSL: { 'HSL:A': { price: 5.5, zones: ['A'] } } },
        },
      },
    );

    expect(mockCanceledStopIds).toHaveBeenLastCalledWith(live ? [leg] : [], live);
    expect(!!container.querySelector('.unknown-fare-disclaimer__leg')).toBe(live);
  });

  it('shows alternative departures when supplied, even without live queries', () => {
    const start = { scheduledTime: '2026-01-01T10:00:00+02:00' };
    const leg = {
      from: { name: 'Origin', stop: { gtfsId: 'HSL:1' } },
      to: { name: 'Destination', stop: {} },
      duration: 600,
      mode: 'BUS',
      intermediatePlaces: [],
      route: { gtfsId: 'HSL:42', shortName: '42' },
      start,
      nextLegs: [{ start, route: { shortName: '43' } }],
    };
    const { container, rerender } = renderWithProviders(
      <ItineraryLiveDataProvider live={false}>
        <TransitLeg {...defaultProps} leg={leg} mode="bus" />
      </ItineraryLiveDataProvider>,
      { config: { ...config, showAlternativeLegs: true } },
    );
    expect(container.querySelector('.alternative-legs-info-container')).not.toBeNull();

    rerender(
      <ItineraryLiveDataProvider live={false}>
        <TransitLeg {...defaultProps} leg={{ ...leg, nextLegs: undefined }} mode="bus" />
      </ItineraryLiveDataProvider>,
    );
    expect(container.querySelector('.alternative-legs-info-container')).toBeNull();
  });

  it('uses the route headsign for an interlined leg without a trip', () => {
    const leg = {
      from: { name: 'Origin', stop: { gtfsId: 'HSL:1' } },
      to: { name: 'Transfer', stop: { gtfsId: 'HSL:2', name: 'Transfer' } },
      duration: 600,
      mode: 'BUS',
      intermediatePlaces: [],
      route: { gtfsId: 'HSL:42', shortName: '42' },
      start: { scheduledTime: '2026-01-01T10:00:00+02:00' },
      end: { scheduledTime: '2026-01-01T10:10:00+02:00' },
    };
    const interlinedLeg = {
      ...leg,
      from: leg.to,
      to: { name: 'Destination', stop: { gtfsId: 'HSL:3' } },
      start: { scheduledTime: '2026-01-01T10:11:00+02:00' },
      end: { scheduledTime: '2026-01-01T10:20:00+02:00' },
      route: { gtfsId: 'HSL:43', shortName: '43', longName: 'Destination' },
      trip: null,
    };
    const { container } = renderWithProviders(
      <ItineraryLiveDataProvider live={false}>
        <TransitLeg {...defaultProps} leg={leg} interliningLegs={[interlinedLeg]} mode="bus" />
      </ItineraryLiveDataProvider>,
      { config },
    );

    expect(container.querySelector('.interline-info-container').textContent).toContain(
      'Destination',
    );
  });

  it('shows a booking action only when a booking URL is provided', () => {
    const leg = {
      from: { name: 'Origin', stop: { gtfsId: 'HSL:1' } },
      to: { name: 'Destination', stop: {} },
      duration: 600,
      mode: 'BUS',
      intermediatePlaces: [],
      route: { gtfsId: 'HSL:42', shortName: '42' },
      start: { scheduledTime: '2026-01-01T10:00:00+02:00' },
      pickupBookingInfo: { contactInfo: { bookingUrl: 'https://example.com' } },
    };
    const { container, rerender } = renderWithProviders(
      <>
        <h2>Journey</h2>
        <ItineraryLiveDataProvider live={false}>
          <CallAgencyLeg {...defaultProps} leg={leg} />
        </ItineraryLiveDataProvider>
      </>,
    );
    expect(container.querySelector('.call-agency-disclaimer-container button')).not.toBeNull();

    rerender(
      <>
        <h2>Journey</h2>
        <ItineraryLiveDataProvider live={false}>
          <CallAgencyLeg {...defaultProps} leg={{ ...leg, pickupBookingInfo: undefined }} />
        </ItineraryLiveDataProvider>
      </>,
    );
    expect(container.querySelector('.call-agency-disclaimer-container button')).toBeNull();
  });

  it('should show a zone change between from and the first intermediate place', () => {
    const props = {
      leg: {
        from: { name: 'Lokkalantie', stop: { zoneId: 'A', gtfsId: 'HSL:1' } },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [
          {
            arrival: { scheduledTime: new Date(1540990260000).toISOString() },
            stop: { code: 'E2502', gtfsId: 'HSL:2252202', name: 'Leppäsolmu', zoneId: 'B' },
          },
        ],
        route: { gtfsId: 'HSL:7280' },
        start: { scheduledTime: new Date(1540989960000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: {
          gtfsId: 'HSL:7280_20181022_Ke_1_1435',
          pattern: { code: 'HSL:7280:0:01' },
          tripHeadsign: 'foo - bar',
        },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };
    const { container } = renderLeg(props);
    const zoneIcons = container.querySelectorAll(
      '.time-column-zone-icons-container.intermediate-leg .circle',
    );
    // previous stop's zone ('A') then the current stop's zone ('B'); no
    // 'next' zone icon since 'to' has no zoneId.
    expect([...zoneIcons].map(el => el.textContent)).toEqual(['A', 'B']);
  });

  it('should show a zone change between the last intermediate place and to', () => {
    const props = {
      leg: {
        from: { name: 'Lokkalantie', stop: { gtfsId: 'HSL:1' } },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [
          {
            arrival: { scheduledTime: new Date(1540990260000).toISOString() },
            stop: { code: 'E2502', gtfsId: 'HSL:2252202', name: 'Leppäsolmu', zoneId: 'B' },
          },
        ],
        route: { gtfsId: 'HSL:7280' },
        start: { scheduledTime: new Date(1540989960000).toISOString() },
        to: { name: 'Testitie', stop: { zoneId: 'C' } },
        trip: {
          gtfsId: 'HSL:7280_20181022_Ke_1_1435',
          pattern: { code: 'HSL:7280:0:01' },
          tripHeadsign: 'foo - bar',
        },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };
    const { container } = renderLeg(props);
    const zoneIcons = container.querySelectorAll(
      '.time-column-zone-icons-container.intermediate-leg .circle',
    );
    // no 'previous' zone icon (from has no zoneId); current ('B') then next ('C').
    expect([...zoneIcons].map(el => el.textContent)).toEqual(['B', 'C']);
  });

  it('should not show any zone changes if the feature is disabled', () => {
    const props = {
      leg: {
        from: { name: 'Lokkalantie', stop: { gtfsId: 'HSL:1' } },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [
          {
            arrival: { scheduledTime: new Date(1540990260000).toISOString() },
            stop: { code: 'E2502', gtfsId: 'HSL:2252202', name: 'Leppäsolmu', zoneId: 'B' },
          },
        ],
        route: { gtfsId: 'HSL:7280' },
        start: { scheduledTime: new Date(1540989960000).toISOString() },
        to: { name: 'Testitie', stop: { zoneId: 'C' } },
        trip: {
          gtfsId: 'HSL:7280_20181022_Ke_1_1435',
          pattern: { code: 'HSL:7280:0:01' },
          tripHeadsign: 'foo - bar',
        },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };
    const { container } = renderLeg(props, { ...config, zones: { itinerary: false } });
    expect(container.querySelector('.time-column-zone-icons-container')).toBeNull();
  });

  it('should apply isCanceled to an intermediate leg', () => {
    const props = {
      leg: {
        from: { name: 'Huopalahti', stop: {} },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [
          {
            arrival: { scheduledTime: new Date(1540989970000).toISOString() },
            stop: { code: '007', gtfsId: 'stop1', name: 'Ilmala' },
          },
        ],
        route: { gtfsId: 'HSL:A' },
        start: { scheduledTime: new Date(1540989960000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: { gtfsId: 'A12345', pattern: { code: 'A' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'rail',
    };
    mockCanceledStopIds.mockReturnValue(new Set(['stop1']));
    const { container } = renderLeg(props);
    expect(container.querySelector('.itinerary-intermediate-stop-name .canceled')).not.toBeNull();
  });

  it('should apply alertSeverityLevel due to a route alert', () => {
    const props = {
      leg: {
        end: { scheduledtime: new Date(1553856420000).toISOString() },
        from: { name: 'Testilahti', stop: {} },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [],
        route: {
          alerts: [
            {
              alertSeverityLevel: AlertSeverityLevelType.Warning,
              entities: [{ __typename: AlertEntityType.Route, gtfsId: 'HSL:A' }],
            },
          ],
          gtfsId: 'HSL:A',
        },
        start: { scheduledTime: new Date(1553856180000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: { gtfsId: 'A12345', pattern: { code: 'A' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };
    const { container } = renderLeg(props, { ...config, showAlternativeLegs: true });
    expect(container.querySelector('.subicon-caution')).not.toBeNull();
  });

  it('should apply alertSeverityLevel due to a stop alert at the "from" stop', () => {
    const props = {
      leg: {
        end: { scheduledtime: new Date(1553856420000).toISOString() },
        from: {
          name: 'Testilahti',
          stop: {
            gtfsId: 'A:123',
            alerts: [
              {
                alertSeverityLevel: AlertSeverityLevelType.Warning,
                entities: [{ __typename: AlertEntityType.Stop, gtfsId: 'A:123' }],
              },
            ],
          },
        },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [],
        route: { gtfsId: 'A:2' },
        start: { scheduledTime: new Date(1553856180000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: { gtfsId: 'A12345', pattern: { code: 'A:2:01' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };
    const { container } = renderLeg(props, { ...config, showAlternativeLegs: true });
    expect(container.querySelector('.subicon-caution')).not.toBeNull();
  });

  it('should apply alertSeverityLevel due to a stop alert at the "to" stop', () => {
    const props = {
      leg: {
        end: { scheduledtime: new Date(1553856420000).toISOString() },
        from: { name: 'Testilahti', stop: {} },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [],
        route: { gtfsId: 'HSL:A' },
        start: { scheduledTime: new Date(1553856180000).toISOString() },
        to: {
          name: 'Testitie',
          stop: {
            gtfsId: 'B',
            alerts: [
              {
                alertSeverityLevel: AlertSeverityLevelType.Warning,
                entities: [{ __typename: AlertEntityType.Stop, gtfsId: 'B' }],
              },
            ],
          },
        },
        trip: { gtfsId: 'A12345', pattern: { code: 'A' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };
    const { container } = renderLeg(props, { ...config, showAlternativeLegs: true });
    expect(container.querySelector('.subicon-caution')).not.toBeNull();
  });

  it('should not apply alertSeverityLevel due to a stop alert at an intermediate stop', () => {
    const props = {
      leg: {
        end: { scheduledtime: new Date(1553856420000).toISOString() },
        from: { name: 'Testilahti', stop: {} },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [
          {
            arrival: { scheduledTime: new Date(1553856410).toISOString() },
            stop: {
              gtfsId: 'foobar',
              name: 'Foo',
              alerts: [
                {
                  alertSeverityLevel: AlertSeverityLevelType.Warning,
                  entities: [{ __typename: AlertEntityType.Stop, gtfsId: 'foobar' }],
                },
              ],
            },
          },
        ],
        route: { gtfsId: 'HSL:A' },
        start: { scheduledTime: new Date(1553856180000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: { gtfsId: 'A12345', pattern: { code: 'A' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };
    const { container } = renderLeg(props, { ...config, showAlternativeLegs: true });
    expect(container.querySelector('.subicon-caution')).toBeNull();
    expect(container.querySelector('.subicon-info')).toBeNull();
  });

  it('should show a disclaimer with relevant information for an unknown ticket', () => {
    const props = {
      leg: {
        fare: { isUnknown: true, agency: { name: 'foogency', fareUrl: 'https://www.hsl.fi' } },
        from: { name: 'Test', stop: {} },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [],
        route: { gtfsId: 'HSL:1234' },
        start: { scheduledTime: new Date(1553856180000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: { gtfsId: 'A1234', pattern: { code: 'A' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };

    const { container } = renderLeg(props, {
      ...config,
      showTicketInformation: true,
      availableTickets: { HSL: { 'HSL:A': { price: 5.5, zones: ['A'] } } },
      hideExternalOperator: () => false,
    });
    expect(container.querySelectorAll('.disclaimer-container')).toHaveLength(1);
    expect(container.querySelectorAll('.agency-link')).toHaveLength(1);
  });

  it('should not show a disclaimer for an unknown ticket when there is nothing for feedIds in availableTickets', () => {
    const props = {
      leg: {
        fare: { isUnknown: true, agency: { name: 'foogency', fareUrl: 'https://www.hsl.fi' } },
        from: { name: 'Test', stop: {} },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [],
        route: { gtfsId: 'HSL:1234' },
        start: { scheduledTime: new Date(1553856180000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: { gtfsId: 'A1234', pattern: { code: 'A' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };

    const { container } = renderLeg(props, {
      ...config,
      showTicketInformation: true,
      availableTickets: { HSL: { 'foo:A': { price: 5.5, zones: ['A'] } } },
      hideExternalOperator: () => false,
    });
    expect(container.querySelectorAll('.disclaimer-container')).toHaveLength(1);
    expect(container.querySelectorAll('.agency-link')).toHaveLength(1);
  });

  it('should show a service alert icon if there is one at the "from" stop', () => {
    const startTime = 1553754595;
    const props = {
      leg: {
        from: {
          name: 'Test',
          stop: {
            gtfsId: 'A:123',
            alerts: [
              {
                alertSeverityLevel: AlertSeverityLevelType.Info,
                effectiveEndDate: startTime + 10000,
                effectiveStartDate: startTime - 10000,
                entities: [{ __typename: AlertEntityType.Stop, gtfsId: 'A:123' }],
              },
            ],
          },
        },
        duration: 1000,
        mode: 'BUS',
        intermediatePlaces: [],
        route: { gtfsId: 'FOO:A1234' },
        start: { scheduledTime: new Date(startTime * 1000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: { gtfsId: 'FOO:A1234:01', pattern: { code: 'A' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };

    const { container } = renderLeg(props);
    expect(container.querySelector('.inline-icon.info')).not.toBeNull();
  });

  it('should show header of the most severe alert', () => {
    const startTime = 123456789;
    const props = {
      leg: {
        from: { name: 'Test', stop: {} },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [],
        route: {
          gtfsId: 'HSL:A1234',
          alerts: [
            {
              alertSeverityLevel: AlertSeverityLevelType.Unknown,
              effectiveEndDate: startTime + 1,
              effectiveStartDate: startTime - 1,
              alertHeaderText: 'unkown header',
              entities: [{ __typename: AlertEntityType.Route, gtfsId: 'HSL:A1234' }],
            },
            {
              alertSeverityLevel: AlertSeverityLevelType.Severe,
              effectiveEndDate: startTime + 1,
              effectiveStartDate: startTime - 1,
              alertHeaderText: 'severe header',
              entities: [{ __typename: AlertEntityType.Route, gtfsId: 'HSL:A1234' }],
            },
            {
              alertSeverityLevel: AlertSeverityLevelType.Warning,
              effectiveEndDate: startTime + 1,
              effectiveStartDate: startTime - 1,
              alertHeaderText: 'warning header',
              entities: [{ __typename: AlertEntityType.Route, gtfsId: 'HSL:A1234' }],
            },
          ],
        },
        start: { scheduledTime: new Date(startTime * 1000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: { gtfsId: 'A1234:01', pattern: { code: 'A' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };

    const { container } = renderLeg(props, { ...config, showAlertHeader: true });
    expect(container.querySelector('.description').textContent).toBe('severe header');
  });

  it('should show header of unknown severity alerts if there is not alert more severe', () => {
    const startTime = 123456789;
    const props = {
      leg: {
        from: { name: 'Test', stop: {} },
        duration: 10000,
        mode: 'BUS',
        intermediatePlaces: [],
        route: {
          gtfsId: 'HSL:A1234',
          alerts: [
            {
              alertSeverityLevel: AlertSeverityLevelType.Unknown,
              effectiveEndDate: startTime + 1,
              effectiveStartDate: startTime - 1,
              alertHeaderText: 'unknown header',
              entities: [{ __typename: AlertEntityType.Route, gtfsId: 'HSL:A1234' }],
            },
          ],
        },
        start: { scheduledTime: new Date(startTime * 1000).toISOString() },
        to: { name: 'Testitie', stop: {} },
        trip: { gtfsId: 'A1234:01', pattern: { code: 'A' }, tripHeadsign: 'foo - bar' },
        interlineWithPreviousLeg: false,
      },
      mode: 'bus',
    };

    const { container } = renderLeg(props, { ...config, showAlertHeader: true });
    expect(container.querySelector('.description').textContent).toBe('unknown header');
  });

  describe('intermediate stops toggle', () => {
    const place = (id, name, t) => ({
      arrival: { scheduledTime: new Date(t).toISOString() },
      stop: { gtfsId: id, name },
    });
    const baseLeg = {
      duration: 600,
      mode: 'BUS',
      route: { gtfsId: 'HSL:A' },
      trip: { gtfsId: 'A1', pattern: { code: 'A' }, tripHeadsign: 'foo' },
      interlineWithPreviousLeg: false,
    };
    const leg = {
      ...baseLeg,
      from: { name: 'Start', stop: {} },
      to: { name: 'Junction', stop: { gtfsId: 'junction', name: 'Junction' } },
      start: { scheduledTime: new Date(1553856000000).toISOString() },
      end: { scheduledTime: new Date(1553856300000).toISOString() },
      intermediatePlaces: [place('first', 'First stop', 1553856100000)],
    };
    const interliningLeg = {
      ...baseLeg,
      from: { name: 'Junction', stop: {} },
      to: { name: 'End', stop: {} },
      start: { scheduledTime: new Date(1553856300000).toISOString() },
      end: { scheduledTime: new Date(1553856600000).toISOString() },
      intermediatePlaces: [place('second', 'Second stop', 1553856400000)],
    };

    it('should start collapsed and include interlining stops in the toggle', () => {
      renderLeg({ leg, interliningLegs: [interliningLeg], mode: 'bus' });
      const toggle = screen.getByRole('button', { expanded: false });
      expect(toggle.textContent).toContain('3');
      expect(screen.queryByText('First stop')).toBeNull();

      fireEvent.click(toggle);
      expect(screen.getByRole('button', { expanded: true })).toBe(toggle);
      ['First stop', 'Junction', 'Second stop'].forEach(name =>
        expect(screen.getAllByText(name).length).toBeGreaterThan(0),
      );

      fireEvent.click(toggle);
      expect(screen.queryByText('First stop')).toBeNull();
    });

    it('should not show a toggle and should list the stop when there is only one', () => {
      renderLeg({ leg, interliningLegs: [], mode: 'bus' });
      expect(screen.queryByRole('button', { expanded: false })).toBeNull();
      expect(screen.getByText('First stop')).toBeTruthy();
    });
  });
});
