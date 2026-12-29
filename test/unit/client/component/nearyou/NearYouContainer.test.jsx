import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { Component as NearYouContainer } from '../../../../../src/client/component/nearyou/NearYouContainer';

const severeAlert = {
  id: 'a1',
  feed: 'tampere',
  alertSeverityLevel: 'SEVERE',
  alertHeaderText: 'Tram line closed',
  alertDescriptionText: 'Trams do not run between the stops',
  effectiveStartDate: 0,
  effectiveEndDate: 4102444800,
  entities: [{ __typename: 'Route', mode: 'TRAM', shortName: '3' }],
};

const stopEdge = (gtfsId, alerts) => ({
  node: {
    distance: 100,
    place: {
      __typename: 'Stop',
      gtfsId,
      stoptimesWithoutPatterns: [{ scheduledArrival: 1 }],
      routes: [{ alerts }],
      stopFragment: {},
    },
  },
});

const renderContainer = (edges, prioritizedStops = []) =>
  renderWithProviders(
    <NearYouContainer
      places={{ nearest: { edges } }}
      currentTime={1000}
      relay={{ hasMore: () => false }}
      position={{ lat: 61.4, lon: 23.8 }}
      prioritizedStops={prioritizedStops}
      mode="TRAM"
      favouriteIds={new Set()}
    />,
  );

describe('<NearYouContainer />', () => {
  it('shows the disruption banner for severe alerts on the nearby stops', () => {
    renderContainer([stopEdge('tampere:1', [severeAlert])]);
    expect(screen.queryByText('Trams do not run between the stops')).not.toBeNull();
  });

  it('ignores alerts of prioritized stops that are not listed', () => {
    renderContainer([stopEdge('tampere:1', [severeAlert])], ['tampere:1']);
    expect(screen.queryByText('Trams do not run between the stops')).toBeNull();
  });
});
