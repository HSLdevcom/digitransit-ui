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

  it.each([
    ['ordinary known fare', undefined, 'known', {}, 'Ticket', 'https://example.com/tickets'],
    ['ready shared fare', 'ready', 'known', {}, 'Ticket', 'https://example.com/tickets'],
    [
      'loading with saved fare',
      'loading',
      'known',
      { ticketLink: { en: 'https://example.com/info' } },
      'Ticket information',
      'https://example.com/info',
    ],
    [
      'unavailable with saved fare',
      'unavailable',
      'known',
      { ticketLink: { en: 'https://example.com/info' } },
      'Ticket information',
      'https://example.com/info',
    ],
    [
      'loading without information URL',
      'loading',
      'empty',
      {},
      'Ticket',
      'https://example.com/tickets',
    ],
    [
      'ordinary without sale URL',
      undefined,
      'known',
      { navigatorTicketLink: undefined, ticketLink: { en: 'https://example.com/info' } },
      null,
      null,
    ],
    [
      'ready without sale URL',
      'ready',
      'known',
      { navigatorTicketLink: undefined, ticketLink: { en: 'https://example.com/info' } },
      null,
      null,
    ],
    ['unknown fare', 'ready', 'empty', {}, null, null],
    ['disabled', 'ready', 'known', { showTicketInformation: false }, null, null],
    ['no usable URLs', 'loading', 'empty', { navigatorTicketLink: {}, ticketLink: {} }, null, null],
    [
      'unconfirmed walk',
      'loading',
      'walk',
      { ticketLink: { en: 'https://example.com/info' } },
      null,
      null,
    ],
  ])('resolves one ticket link for %s', (_description, status, fareCase, overrides, name, href) => {
    const leg = { ...ticketLeg(), transitLeg: true };
    if (fareCase === 'empty') {
      leg.fareProducts = [];
    } else if (fareCase === 'walk') {
      leg.mode = 'WALK';
      leg.transitLeg = false;
      leg.route = null;
      leg.fareProducts = [];
    }
    const parentClick = vi.fn();
    const { container, getByRole } = renderWithProviders(
      <div role="presentation" onClick={parentClick}>
        <NaviBottom
          setNavigation={() => {}}
          arrival={arrival}
          time={time}
          legs={[leg]}
          sharedFareStatus={status}
        />
      </div>,
      { config: { ...config, ticketLink: undefined, ...overrides } },
    );

    const sheet = container.querySelector('.navi-bottom-sheet');
    const links = sheet.querySelectorAll('a.navi-ticket-button');
    expect(links).toHaveLength(href ? 1 : 0);
    expect(sheet.classList.contains('ticket-link')).toBe(Boolean(href));
    const [first, second] = sheet.children;
    expect(first.classList.contains(href ? 'navi-close-button' : 'navi-time')).toBe(true);
    expect(second.classList.contains(href ? 'navi-time' : 'navi-close-button')).toBe(true);
    if (href) {
      const link = getByRole('link', { name });
      expect(link.getAttribute('href')).toBe(href);
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      link.addEventListener('click', event => event.preventDefault());
      fireEvent.click(link);
      expect(parentClick).not.toHaveBeenCalled();
    }
  });
});
