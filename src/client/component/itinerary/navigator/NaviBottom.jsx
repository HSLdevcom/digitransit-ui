import cx from 'classnames';
import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { addAnalyticsEvent } from '../../../../shared/utils/analyticsUtils';
import { legShape } from '../../../utils/shapes';
import { epochToTime, durationToString } from '../../../utils/timeUtils';
import { getFaresFromLegs, shouldShowFareInfo } from '../../../utils/fareUtils';
import localizedUrl from '../../../utils/urlUtils';
import { useConfigContext } from '../../../hooks/ConfigContext';

export default function NaviBottom({ setNavigation, arrival, time, legs, sharedFareStatus }) {
  const intl = useIntl();
  const config = useConfigContext();
  const { locale } = intl;

  const handleClose = () => {
    addAnalyticsEvent({ category: 'Itinerary', event: 'navigator', action: 'cancel_navigation' });
    setNavigation(false);
  };

  const handleTicketButtonClick = e => {
    e.stopPropagation();
  };

  const isTicketSaleActive =
    config.navigatorTicketLink &&
    shouldShowFareInfo(config, legs) &&
    getFaresFromLegs(legs, config)?.find(f => !f.isUnknown);
  const informationLink = localizedUrl(config.ticketLink, locale);
  const generalTicketLink =
    sharedFareStatus &&
    sharedFareStatus !== 'ready' &&
    shouldShowFareInfo(config, legs) &&
    legs.some(leg => leg.transitLeg && leg.route) &&
    (informationLink || localizedUrl(config.navigatorTicketLink, locale));
  const hasTicketLink = isTicketSaleActive || generalTicketLink;

  const remainingDuration = arrival >= time ? durationToString(intl, arrival - time) : null;

  const sheetClasses = cx('navi-bottom-sheet', { 'ticket-link': hasTicketLink });

  const closeButton = (
    <button type="button" onClick={handleClose} className="navi-close-button">
      <FormattedMessage id="navigation-quit" />
    </button>
  );

  const durationDiv = remainingDuration && (
    <div className="navi-time" aria-live="polite" role="status">
      <FormattedMessage id="travel-time-label">
        {msg => <span className="sr-only">{msg}</span>}
      </FormattedMessage>
      {remainingDuration}
      <FormattedMessage id="arriving-at">
        {msg => <span className="sr-only">{msg}</span>}
      </FormattedMessage>
      <FormattedMessage id="at-time">
        {msg => (
          <span className="navi-daytime">
            {msg} {epochToTime(arrival, config)}
          </span>
        )}
      </FormattedMessage>
    </div>
  );

  const [FirstElement, SecondElement] = hasTicketLink
    ? [closeButton, durationDiv]
    : [durationDiv, closeButton];

  return (
    <div className={sheetClasses}>
      {FirstElement}
      {SecondElement}
      {isTicketSaleActive && (
        /* TODO HSL hack, make link below configurable */
        <a
          className="navi-ticket-button"
          href={localizedUrl(config.navigatorTicketLink, locale)}
          onClick={handleTicketButtonClick}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FormattedMessage id="navigation-ticket" />
        </a>
      )}
      {!isTicketSaleActive && generalTicketLink && (
        <a
          className="navi-ticket-button"
          href={generalTicketLink}
          onClick={handleTicketButtonClick}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FormattedMessage id={informationLink ? 'ticket-information' : 'navigation-ticket'} />
        </a>
      )}
    </div>
  );
}

NaviBottom.propTypes = {
  setNavigation: PropTypes.func.isRequired,
  arrival: PropTypes.number.isRequired,
  time: PropTypes.number.isRequired,
  legs: PropTypes.arrayOf(legShape).isRequired,
  sharedFareStatus: PropTypes.oneOf(['loading', 'ready', 'unavailable']),
};
