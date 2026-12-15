import { graphql } from 'react-relay';

export default graphql`
  query CanceledTripsForRouteQuery(
    $patternIds: [String!]!
    $runningTimeRanges: [OffsetDateTimeRangeInput!]
  ) {
    patterns: patternsByIds(ids: $patternIds) {
      code
      headsign
      route {
        gtfsId
      }
      stops {
        name
      }
      canceledTrips(runningTimeRanges: $runningTimeRanges) {
        serviceDate
        trip {
          gtfsId
          stoptimes {
            scheduledDeparture
          }
          directionId
          pattern {
            code
            headsign
          }
          route {
            gtfsId
            shortName
          }
        }
      }
    }
  }
`;
