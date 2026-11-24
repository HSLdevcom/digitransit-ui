import { graphql } from 'react-relay';

export const SharedItineraryFragment = graphql`
  fragment SharedItineraryFragment on Itinerary {
    ...ItineraryDetailsFragment @relay(mask: false)
    ...ItineraryFragment @relay(mask: false)
    legs {
      ...LegAgencyInfoFragment @relay(mask: false)
      fareProducts {
        product {
          __typename
        }
      }
      stopCalls {
        schedule {
          time {
            __typename
          }
        }
        stopLocation {
          __typename
        }
      }
    }
  }
`;
