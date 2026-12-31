import { screen } from '@testing-library/react';
import StopNearYouDepartureRowContainer from '../../../../../src/client/component/nearyou/StopNearYouDepartureRowContainer';
import * as DepartureRowModule from '../../../../../src/client/component/DepartureRow';
import { renderWithProviders } from '../../../helpers/mock-providers';

// eslint-disable-next-line react/prop-types
const DepartureRowStub = ({ departure: { headsign } }) => (
  <tr>
    <td>{headsign}</td>
  </tr>
);

const trip = { gtfsId: 'HSL:trip' };

const makeStopTime = (headsign, realtimeDeparture, stopPositionInPattern) => ({
  headsign,
  realtimeDeparture,
  serviceDay: 1700000000,
  stopPositionInPattern,
  trip,
});

describe('<StopNearYouDepartureRowContainer />', () => {
  beforeEach(() => {
    vi.spyOn(DepartureRowModule, 'default', 'get').mockReturnValue(DepartureRowStub);
  });

  it('renders multiple visits by the same trip without duplicate keys', () => {
    renderWithProviders(
      <StopNearYouDepartureRowContainer
        stopTimes={[makeStopTime('Second visit', 2000, 5), makeStopTime('First visit', 1000, 2)]}
        openCapacityModal={() => {}}
        currentTime={1700000000}
        isStation
      />,
    );

    expect(screen.getAllByRole('row').map(row => row.textContent)).toEqual([
      'First visit',
      'Second visit',
    ]);
  });
});
