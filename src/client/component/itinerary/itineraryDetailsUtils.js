import { isBikeParkLeg } from '../../utils/legUtils';

export function getBoardingInformationFlags({
  legs,
  biking,
  driving,
  bikePublicItineraryCount,
  carPublicItineraryCount,
}) {
  const containsBiking = biking.duration > 0 && biking.distance > 0;
  const containsDriving = driving.duration > 0 && driving.distance > 0;

  return {
    showBikeBoardingInformation:
      containsBiking && bikePublicItineraryCount > 0 && !legs.some(isBikeParkLeg),
    showCarBoardingInformation: containsDriving && carPublicItineraryCount > 0,
  };
}
