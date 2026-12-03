import PropTypes from 'prop-types';
import Link from 'found/Link';
import cx from 'classnames';
import { useIntl } from 'react-intl';
import { alertSeverityCompare, isAlertValid } from '../../utils/alertUtils';
import { PREFIX_DISRUPTION, routePagePath } from '../../../shared/utils/path';
import styles from './StopAlertLink.module.scss';

export default function StopAlertLink({
  alerts,
  stopName,
  currentTime,
  pattern,
  route,
  className = undefined,
}) {
  const intl = useIntl();
  const alert = [...(alerts || [])]
    .filter(item => item?.id && isAlertValid(item, currentTime))
    .sort(alertSeverityCompare)[0];

  if (!alert || !pattern || !route) {
    return null;
  }

  const label = intl.formatMessage({ id: 'stop-show-alert' });

  return (
    <Link
      className={cx(styles.link, className)}
      aria-label={`${label}${stopName ? `, ${stopName}` : ''}`}
      to={routePagePath(
        route,
        PREFIX_DISRUPTION,
        pattern,
        undefined,
        `?alertId=${encodeURIComponent(alert.id)}`,
      )}
    >
      {label}
      <span aria-hidden="true"> ›</span>
    </Link>
  );
}

StopAlertLink.propTypes = {
  alerts: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      alertSeverityLevel: PropTypes.string,
      effectiveEndDate: PropTypes.number,
      effectiveStartDate: PropTypes.number,
    }),
  ),
  stopName: PropTypes.string,
  currentTime: PropTypes.number.isRequired,
  pattern: PropTypes.string,
  route: PropTypes.string,
  className: PropTypes.string,
};
