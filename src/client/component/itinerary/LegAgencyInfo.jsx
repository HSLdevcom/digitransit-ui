import PropTypes from 'prop-types';
import { useFragment } from 'react-relay';
import get from 'lodash/get';
import { legShape } from '../../utils/shapes';
import AgencyInfo from '../AgencyInfo';
import { LegAgencyInfoFragment } from './queries/LegAgencyInfoFragment';
import { useConfigContext } from '../../hooks/ConfigContext';

export function LegAgencyInfoContent({ leg, snapshot = false }) {
  const config = useConfigContext();
  const agencyName = get(leg, 'agency.name');
  const url = get(leg, 'agency.fareUrl') || get(leg, 'agency.url');
  const show = get(config, 'agency.show', false);
  if (show && agencyName) {
    return (
      <div className="itinerary-leg-agency">
        {snapshot ? agencyName : url && <AgencyInfo url={url} agencyName={agencyName} />}
      </div>
    );
  }
  return null;
}

LegAgencyInfoContent.propTypes = { leg: legShape.isRequired, snapshot: PropTypes.bool };

export default function LegAgencyInfo({ leg: legRef }) {
  const leg = useFragment(LegAgencyInfoFragment, legRef);
  return <LegAgencyInfoContent leg={leg} />;
}

LegAgencyInfo.propTypes = { leg: legShape.isRequired };
