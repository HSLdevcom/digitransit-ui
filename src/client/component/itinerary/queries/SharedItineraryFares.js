import { graphql } from 'react-relay';

export const sharedItineraryFares = graphql`
  query SharedItineraryFaresQuery(
    $fromPlace: PlanLabeledLocationInput!
    $toPlace: PlanLabeledLocationInput!
    $modes: PlanModesInput!
    $datetime: PlanDateTimeInput!
    $walkReluctance: Reluctance
    $walkBoardCost: Cost
    $carReluctance: Reluctance
    $minTransferTime: Duration
    $walkSpeed: Speed
    $wheelchair: Boolean
    $transferPenalty: Cost
    $bikeSpeed: Speed
    $allowedRentalNetworks: [String!]
    $after: String
    $first: Int
    $before: String
    $last: Int
    $via: [PlanViaLocationInput!]
    $filters: [TransitFilterInput!]
    $bookingTime: OffsetDateTime!
  ) {
    plan: planConnection(
      dateTime: $datetime
      after: $after
      first: $first
      before: $before
      last: $last
      origin: $fromPlace
      destination: $toPlace
      modes: $modes
      via: $via
      flex: { bookingTime: $bookingTime }
      preferences: {
        accessibility: { wheelchair: { enabled: $wheelchair } }
        street: {
          bicycle: { speed: $bikeSpeed, rental: { allowedNetworks: $allowedRentalNetworks } }
          scooter: { rental: { allowedNetworks: $allowedRentalNetworks } }
          walk: { speed: $walkSpeed, reluctance: $walkReluctance, boardCost: $walkBoardCost }
          car: { reluctance: $carReluctance }
        }
        transit: {
          transfer: { cost: $transferPenalty, slack: $minTransferTime }
          filters: $filters
        }
      }
    ) {
      edges {
        node {
          legs {
            mode
            transitLeg
            rentedBike
            start {
              scheduledTime
            }
            end {
              scheduledTime
            }
            from {
              lat
              lon
              stop {
                gtfsId
              }
            }
            to {
              lat
              lon
              stop {
                gtfsId
              }
            }
            trip {
              gtfsId
            }
            fareProducts {
              id
              product {
                id
                ... on DefaultFareProduct {
                  price {
                    amount
                  }
                }
              }
            }
          }
        }
      }
    }
  }
`;
