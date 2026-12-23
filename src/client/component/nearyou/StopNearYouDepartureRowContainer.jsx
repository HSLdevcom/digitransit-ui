import PropTypes from 'prop-types';
import DepartureRow from '../DepartureRow';

export default function StopNearYouDepartureRowContainer({
  stopTimes,
  openCapacityModal,
  isParentTabActive = false,
  currentTime,
  isStation,
}) {
  const sortedStopTimes = stopTimes
    .slice()
    .sort((a, b) => a.serviceDay + a.realtimeDeparture - (b.serviceDay + b.realtimeDeparture));
  const departures = sortedStopTimes.map(row => {
    const departureTime = row.serviceDay + row.realtimeDeparture;
    const key = `${row.trip.gtfsId}-${row.serviceDay}-${row.stopPositionInPattern}`;
    return (
      <DepartureRow
        key={key}
        departure={row}
        departureTime={departureTime}
        currentTime={currentTime}
        showPlatformCode={isStation}
        showLink
        onCapacityClick={openCapacityModal}
        isParentTabActive={isParentTabActive}
      />
    );
  });
  return (
    <table className="near-departures-container" role="presentation">
      <tbody>{departures}</tbody>
    </table>
  );
}

StopNearYouDepartureRowContainer.propTypes = {
  stopTimes: PropTypes.arrayOf(PropTypes.shape({ distance: PropTypes.number })).isRequired,
  isStation: PropTypes.bool.isRequired,
  currentTime: PropTypes.number.isRequired,
  openCapacityModal: PropTypes.func.isRequired,
  isParentTabActive: PropTypes.bool,
};
