import { fireEvent } from '@testing-library/react';
import DepartureRow from '../../../../src/client/component/DepartureRow';
import * as occupancyUtil from '../../../../src/client/utils/occupancyUtil';
import { renderWithProviders } from '../../helpers/mock-providers';

const departure = {
  headsign: 'Länsisatama',
  realtime: false,
  trip: {
    gtfsId: 'HSL:1',
    wheelchairAccessible: 'POSSIBLE',
    route: { shortName: '9', mode: 'TRAM', alerts: [] },
    pattern: { code: 'HSL:9:0:01', route: { gtfsId: 'HSL:9' } },
  },
  stop: {},
};

const renderRow = props =>
  renderWithProviders(
    <table>
      <tbody>
        <tr>
          <DepartureRow departure={departure} departureTime={2000} currentTime={1000} {...props} />
        </tr>
      </tbody>
    </table>,
  );

const bullet = container => container.querySelector('.departure-details-bullet');

describe('<DepartureRow /> accessibility details', () => {
  afterEach(() => vi.restoreAllMocks());

  it('separates the occupancy and accessibility icons with a bullet', () => {
    vi.spyOn(occupancyUtil, 'getCapacity').mockReturnValue('seats-available');
    const { container } = renderRow();

    expect(bullet(container)).toBeTruthy();
  });

  it('shows no bullet when there is no occupancy information', () => {
    vi.spyOn(occupancyUtil, 'getCapacity').mockReturnValue(null);
    const { container } = renderRow();

    expect(bullet(container)).toBeNull();
    expect(container.querySelector('.departure-accessibility')).toBeTruthy();
  });

  it('shows no accessibility icon when the trip has no accessibility data', () => {
    vi.spyOn(occupancyUtil, 'getCapacity').mockReturnValue('seats-available');
    const noData = { ...departure, trip: { ...departure.trip, wheelchairAccessible: null } };
    const { container } = renderRow({ departure: noData });

    expect(container.querySelector('.departure-accessibility')).toBeNull();
    expect(bullet(container)).toBeNull();
  });

  it('shows the unknown status when the feed explicitly reports no information', () => {
    vi.spyOn(occupancyUtil, 'getCapacity').mockReturnValue(null);
    const unknown = {
      ...departure,
      trip: { ...departure.trip, wheelchairAccessible: 'NO_INFORMATION' },
    };
    const { container } = renderRow({ departure: unknown });

    expect(container.querySelector('.departure-accessibility')).toBeTruthy();
  });

  it('keeps occupancy in its own column when requested, leaving accessibility in the details line', () => {
    vi.spyOn(occupancyUtil, 'getCapacity').mockReturnValue('seats-available');
    const { container } = renderRow({ capacityColumn: true });

    expect(container.querySelector('.capacity-cell .capacity-icon-container')).toBeTruthy();
    expect(container.querySelector('.departure-details .capacity-icon-container')).toBeNull();
    expect(bullet(container)).toBeNull();
    expect(container.querySelector('.departure-accessibility')).toBeTruthy();
  });

  it('has no accessibility violations with an occupancy icon', async () => {
    vi.spyOn(occupancyUtil, 'getCapacity').mockReturnValue('seats-available');
    renderRow({ onCapacityClick: vi.fn() });

    await expect(document.body).toHaveNoA11yViolations();
  });

  it('opens the occupancy info when the icon is clicked', () => {
    vi.spyOn(occupancyUtil, 'getCapacity').mockReturnValue('seats-available');
    const onCapacityClick = vi.fn();
    const { container } = renderRow({ onCapacityClick });

    fireEvent.click(container.querySelector('.capacity-icon-container'));

    expect(onCapacityClick).toHaveBeenCalledTimes(1);
  });
});
