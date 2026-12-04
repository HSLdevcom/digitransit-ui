import { graphql } from 'react-relay';

export default graphql`
  query CanceledTripsForModeQuery(
    $mode: TransitMode!
    $runningTimeRanges: [OffsetDateTimeRangeInput!]
  ) {
    canceledTripsSummary(
      filters: { include: { modes: [$mode], runningTimeRanges: $runningTimeRanges } }
    ) {
      routes {
        route {
          gtfsId
          shortName
        }
        patterns {
          pattern {
            code
          }
        }
      }
    }
  }
`;
