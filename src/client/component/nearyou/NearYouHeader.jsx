import PropTypes from 'prop-types';
import { Link } from 'found';
import { stopShape } from '../../utils/shapes';
import AddressRow from '../AddressRow';
import ZoneIcon from '../ZoneIcon';
import PlatformNumber from '../PlatformNumber';
import FavouriteStopContainer from '../FavouriteStopContainer';
import { getZoneLabel } from '../../utils/legUtils';
import { useConfigContext } from '../../hooks/ConfigContext';
import { splitGtfsId } from '../../../shared/utils/gtfs';
import SrMessage from '../SrMessage';

export default function NearYouHeader({ stop, desc, isStation = false, linkAddress, mode }) {
  const config = useConfigContext();
  const zoneId = isStation && stop.stops.length ? stop.stops[0].zoneId : stop.zoneId;
  return (
    <div className="stop-near-you-header-container">
      <div className="stop-header-content">
        <Link
          onClick={e => {
            e.stopPropagation();
          }}
          to={linkAddress}
        >
          <h2 className="stop-near-you-name">
            {stop.name}
            <SrMessage>
              <PlatformNumber number={stop.platformCode} short={false} mode={mode} />
            </SrMessage>
          </h2>
        </Link>
        <div className="stop-near-you-info">
          <AddressRow desc={desc} code={stop.code} isTerminal={isStation} />
          <PlatformNumber number={stop.platformCode} short mode={mode} />
          {zoneId &&
            config.zones.stops &&
            config.feedIds.includes(splitGtfsId(stop.gtfsId).feedId) && (
              <ZoneIcon zoneId={getZoneLabel(zoneId, config)} showUnknown={false} />
            )}
        </div>
      </div>
      <FavouriteStopContainer
        className="stop-favourite-container"
        stop={stop}
        isTerminal={isStation}
      />
    </div>
  );
}

NearYouHeader.propTypes = {
  stop: stopShape.isRequired,
  linkAddress: PropTypes.string.isRequired,
  desc: PropTypes.string,
  isStation: PropTypes.bool,
  mode: PropTypes.string.isRequired,
};
