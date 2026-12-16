import { fireEvent } from '@testing-library/react';
import NaviBottom from '../../../../../../src/client/component/itinerary/navigator/NaviBottom';
import { renderWithProviders } from '../../../../helpers/mock-providers';
import { createTestConfig } from '../../../../helpers/mock-context';
import createSnapshot from '../../../../helpers/sharedItineraryFixture';

const time = Date.parse('2026-01-01T08:00:00Z');
const arrival = time + 600000;
const config = createTestConfig({
  navigatorTicketLink: { en: 'https://example.com/tickets' },
  showTicketInformation: true,
  showTicketLinkOnlyWhenTesting: false,
  feedIds: ['HSL'],
  availableTickets: { HSL: { 'HSL:AB': { price: 3.1, zones: ['A', 'B'] } } },
  fareMapping: id => id,
});

function ticketLeg() {
  return {
    mode: 'BUS',
    route: { gtfsId: 'HSL:42', agency: { gtfsId: 'HSL:HSL', name: 'HSL' } },
    fareProducts: [{ id: 'fare', product: { id: 'HSL:AB', price: { amount: 3.1 } } }],
  };
}

describe('<NaviBottom />', () => {
  it('keeps a shared journey usable without fare fields or a ticket-sale link', () => {
    const setNavigation = vi.fn();
    const { getByRole, queryByRole } = renderWithProviders(
      <NaviBottom
        setNavigation={setNavigation}
        arrival={arrival}
        time={time}
        legs={createSnapshot().itinerary.legs}
      />,
      { config },
    );

    expect(queryByRole('link', { name: 'Ticket' })).toBeNull();
    expect(getByRole('status').textContent).toContain('10');
    fireEvent.click(getByRole('button', { name: 'Go back' }));
    expect(setNavigation).toHaveBeenCalledWith(false);
  });

  it('keeps ticket sales available for ordinary journeys with known fares', () => {
    const { getByRole } = renderWithProviders(
      <NaviBottom setNavigation={() => {}} arrival={arrival} time={time} legs={[ticketLeg()]} />,
      { config },
    );

    expect(getByRole('link', { name: 'Ticket' }).getAttribute('href')).toBe(
      'https://example.com/tickets',
    );
  });

  it('offers general ticket information when shared fares are unconfirmed', () => {
    const { getByRole, queryByRole } = renderWithProviders(
      <NaviBottom
        setNavigation={() => {}}
        arrival={arrival}
        time={time}
        legs={[{ ...ticketLeg(), transitLeg: true, fareProducts: [] }]}
        sharedFareStatus="unavailable"
      />,
      { config: { ...config, ticketLink: { en: 'https://example.com/info' } } },
    );

    expect(queryByRole('link', { name: 'Ticket' })).toBeNull();
    expect(getByRole('link', { name: 'Ticket information' }).getAttribute('href')).toBe(
      'https://example.com/info',
    );
  });

  it('uses the generic navigator app link when no ticket information link is configured', () => {
    const { getByRole } = renderWithProviders(
      <NaviBottom
        setNavigation={() => {}}
        arrival={arrival}
        time={time}
        legs={[{ ...ticketLeg(), transitLeg: true, fareProducts: [] }]}
        sharedFareStatus="unavailable"
      />,
      { config: { ...config, ticketLink: undefined } },
    );

    expect(getByRole('link', { name: 'Ticket' }).getAttribute('href')).toBe(
      'https://example.com/tickets',
    );
  });

  it.each([undefined, null])(
    'does not look up partial fare data when a leg has %s fare products',
    fareProducts => {
      const { queryByRole } = renderWithProviders(
        <NaviBottom
          setNavigation={() => {}}
          arrival={arrival}
          time={time}
          legs={[ticketLeg(), { mode: 'WALK', fareProducts }]}
        />,
        { config },
      );

      expect(queryByRole('link', { name: 'Ticket' })).toBeNull();
    },
  );
});
