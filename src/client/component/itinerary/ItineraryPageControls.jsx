import PropTypes from 'prop-types';
import { useRouter } from 'found';
import { FormattedMessage } from 'react-intl';
import OriginDestinationBar from './OriginDestinationBar';
import SearchSettings from './SearchSettings';
import { streetHash } from '../../../shared/utils/path';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import BackButton from '../BackButton';
import SrMessage from '../SrMessage';

export default function ItineraryPageControls({ toggleSettings }) {
  const breakpoint = useBreakpoint();
  const { match } = useRouter();
  const { params } = match;

  const isMobile = breakpoint !== 'large';

  return (
    <div className="summary-navigation-container">
      {isMobile && (
        <BackButton
          title={
            <FormattedMessage id="summary-page.title" defaultMessage="Itinerary suggestions" />
          }
          fallback={
            params.hash === streetHash.bikeAndVehicle ||
            params.hash === streetHash.carAndVehicle ||
            params.hash === streetHash.parkAndRide
              ? 'pop'
              : undefined
          }
        />
      )}

      <SrMessage id="search-fields.sr-instructions" />

      <OriginDestinationBar isMobile={isMobile} />

      <SearchSettings toggleSettings={toggleSettings} />
    </div>
  );
}

ItineraryPageControls.propTypes = { toggleSettings: PropTypes.func.isRequired };
