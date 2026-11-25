import { useFragment } from 'react-relay';
import get from 'lodash/get';
import { legShape } from '../../utils/shapes';
import AgencyInfo from '../AgencyInfo';
import { LegAgencyInfoFragment } from './queries/LegAgencyInfoFragment';
import { useConfigContext } from '../../hooks/ConfigContext';

export function LegAgencyInfoContent({ leg }) {
  const config = useConfigContext();
  const agencyName = get(leg, 'agency.name');
  const url = get(leg, 'agency.fareUrl') || get(leg, 'agency.url');
  const show = get(config, 'agency.show', false);
  if (show) {
    return (
      <div className="itinerary-leg-agency">
        <AgencyInfo url={url} agencyName={agencyName} />
      </div>
    );
  }
  return null;
}

LegAgencyInfoContent.propTypes = { leg: legShape.isRequired };

export default function LegAgencyInfo({ leg: legRef }) {
  const leg = useFragment(LegAgencyInfoFragment, legRef);
  return <LegAgencyInfoContent leg={leg} />;
}

LegAgencyInfo.propTypes = { leg: legShape.isRequired };
