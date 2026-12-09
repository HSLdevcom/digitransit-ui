import { graphql } from 'react-relay';

export const ItineraryFragment = graphql`
  fragment ItineraryFragment on Itinerary {
    start
    end
    emissionsPerPerson {
      co2
    }
    legs {
      realTime
      realtimeState
      transitLeg
      start {
        scheduledTime
        estimated {
          time
        }
      }
      end {
        scheduledTime
        estimated {
          time
        }
      }
      mode
      distance
      duration
      rentedBike
      interlineWithPreviousLeg
      steps {
        feature {
          __typename
          ... on Entrance {
            wheelchairAccessible
          }
        }
      }
      stopCalls {
        schedule {
          time {
            ... on ArrivalDepartureTime {
              arrival
            }
          }
        }
        realTime {
          arrival {
            time
          }
        }
        stopLocation {
          ... on Stop {
            zoneId
            gtfsId
            lat
            lon
            name
            parentStation {
              gtfsId
            }
          }
        }
      }
      route {
        gtfsId
        mode
        shortName
        type
        color
        agency {
          name
          gtfsId
        }
        alerts {
          alertSeverityLevel
          effectiveEndDate
          effectiveStartDate
        }
      }
      trip {
        gtfsId
        isReplacement
        tripShortName
        wheelchairAccessible
        stoptimes {
          stop {
            gtfsId
            platformCode
          }
          scheduledDeparture
        }
        stoptimesForDate {
          serviceDay
          scheduledDeparture
          stop {
            gtfsId
            platformCode
          }
        }
        occupancy {
          occupancyStatus
        }
      }
      from {
        lat
        lon
        name
        stop {
          gtfsId
          wheelchairBoarding
          parentStation {
            gtfsId
          }
          zoneId
          alerts {
            alertSeverityLevel
            effectiveEndDate
            effectiveStartDate
          }
          platformCode
        }
        vehicleRentalStation {
          availableVehicles {
            total
          }
          rentalNetwork {
            networkId
          }
        }
        viaLocationType
      }
      to {
        stop {
          gtfsId
          wheelchairBoarding
          parentStation {
            gtfsId
          }
          zoneId
          alerts {
            alertSeverityLevel
            effectiveEndDate
            effectiveStartDate
          }
        }
        vehicleParking {
          name
          vehicleParkingId
        }
        viaLocationType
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
`;
