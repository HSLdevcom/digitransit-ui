import cx from 'classnames';
import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import SrMessage from '../../SrMessage';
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

  const navigatorLink = localizedUrl(config.navigatorTicketLink, locale);
  const informationLink = localizedUrl(config.ticketLink, locale);
  const unconfirmedShare = sharedFareStatus === 'loading' || sharedFareStatus === 'unavailable';
  let ticketLink = null;
  if (
    (navigatorLink || (unconfirmedShare && informationLink)) &&
    shouldShowFareInfo(config, legs)
  ) {
    if (unconfirmedShare && legs.some(leg => leg.transitLeg && leg.route)) {
      ticketLink = informationLink
        ? { href: informationLink, messageId: 'ticket-information' }
        : { href: navigatorLink, messageId: 'navigation-ticket' };
    } else if (
      !unconfirmedShare &&
      navigatorLink &&
      getFaresFromLegs(legs, config)?.some(fare => !fare.isUnknown)
    ) {
      ticketLink = { href: navigatorLink, messageId: 'navigation-ticket' };
    }
  }
  const hasTicketLink = Boolean(ticketLink);

  const remainingDuration = arrival >= time ? durationToString(intl, arrival - time) : null;

  const sheetClasses = cx('navi-bottom-sheet', { 'ticket-link': hasTicketLink });

  const closeButton = (
    <button type="button" onClick={handleClose} className="navi-close-button">
      <FormattedMessage id="navigation-quit" />
    </button>
  );

  const durationDiv = remainingDuration && (
    <div className="navi-time" aria-live="polite" role="status">
      <SrMessage id="travel-time-label" />
      {remainingDuration}
      <SrMessage id="arriving-at" />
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
      {ticketLink && (
        <a
          className="navi-ticket-button"
          href={ticketLink.href}
          onClick={handleTicketButtonClick}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FormattedMessage id={ticketLink.messageId} />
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
