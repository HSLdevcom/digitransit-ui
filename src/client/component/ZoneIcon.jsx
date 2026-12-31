import cx from 'classnames';
import PropTypes from 'prop-types';
import { useConfigContext } from '../hooks/ConfigContext';
import SrMessage from './SrMessage';

export default function ZoneIcon({ className, zoneId, showUnknown = true }) {
  const config = useConfigContext();
  if (!zoneId) {
    return null;
  }

  const zoneUnknown = Array.isArray(config.unknownZones) && config.unknownZones.includes(zoneId);

  if (!showUnknown && zoneUnknown) {
    return null;
  }

  return (
    <div
      className={cx(
        'zone-icon-container',
        className,
        { 'multi-letter-container': !zoneUnknown && zoneId.length > 1 },
        { 'unknown-container': zoneUnknown },
      )}
    >
      {zoneUnknown && (
        <>
          <SrMessage id="zone-unknown" />
          <div aria-hidden className="unknown">
            ?
          </div>
        </>
      )}
      {!zoneUnknown && (
        <>
          <SrMessage id="zone-info" values={{ zone: zoneId }} />
          <div aria-hidden className={cx('circle', { 'multi-letter': zoneId.length > 1 }, zoneId)}>
            {zoneId}
          </div>
        </>
      )}
    </div>
  );
}

ZoneIcon.propTypes = {
  className: PropTypes.string,
  zoneId: PropTypes.string,
  showUnknown: PropTypes.bool,
};
