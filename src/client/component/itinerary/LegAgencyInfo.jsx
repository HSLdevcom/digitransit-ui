import get from 'lodash/get';
import { legShape } from '../../utils/shapes';
import AgencyInfo from '../AgencyInfo';
import { useConfigContext } from '../../hooks/ConfigContext';

export default function LegAgencyInfo({ leg }) {
  const config = useConfigContext();
  const agencyName = get(leg, 'agency.name');
  const url = get(leg, 'agency.fareUrl') || get(leg, 'agency.url');
  const show = get(config, 'agency.show', false);
  if (show && agencyName) {
    return (
      <div className="itinerary-leg-agency">
        {url ? <AgencyInfo url={url} agencyName={agencyName} /> : agencyName}
      </div>
    );
  }
  return null;
}

LegAgencyInfo.propTypes = { leg: legShape.isRequired };
