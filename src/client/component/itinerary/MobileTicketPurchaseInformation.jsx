import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { fareShape } from '../../utils/shapes';
import { renderZoneTicket } from './ZoneTicket';
import { getAlternativeFares, formatFare } from '../../utils/fareUtils';
import { addAnalyticsEvent } from '../../../shared/utils/analyticsUtils';
import { useConfigContext } from '../../hooks/ConfigContext';

const EMPTY_FARES = [];
const EMPTY_ZONES = [];

export default function MobileTicketPurchaseInformation({
  fares = EMPTY_FARES,
  zones = EMPTY_ZONES,
  fallbackLink,
  fallbackLinkLabel,
}) {
  const config = useConfigContext();
  const intl = useIntl();
  const fare = fares[0]; // Show buy option only if there is single ticket available
  const alternativeFares = getAlternativeFares(
    zones,
    fares.filter(f => !f.isUnknown),
    config.availableTickets,
  );
  const price = config.showTicketPrice && fare.price > 0 ? formatFare(fare) : '';

  const faresInfo = () => {
    const header = `${intl.formatMessage({
      id: 'itinerary-ticket.title',
      defaultMessage: 'Required ticket',
    })}:`;
    return (
      <div className="ticket-container">
        {!fallbackLink && (
          <div className="sr-only">
            <FormattedMessage
              id="mobile-ticket-purchase-aria"
              values={{ ticketName: fare.ticketName, price }}
              defaultMessage="Mobile ticket purchase information. Buy {ticketName} for {price}"
            />
          </div>
        )}
        <div>{header}</div>
        <div className="ticket-type-zone">
          <div className="ticket-identifier">
            {config.useTicketIcons
              ? renderZoneTicket(fare.ticketName, alternativeFares, true)
              : fare.ticketName}
            &nbsp;
            <span className="ticket-description">{price}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="itinerary-ticket-information-purchase">
      {faresInfo()}
      <div className="app-link">
        <a
          className={fallbackLink ? undefined : config.analyticsClass}
          onClick={
            fallbackLink
              ? undefined
              : () => addAnalyticsEvent({ event: 'journey_planner_open_app' })
          }
          href={fallbackLink || config.ticketPurchaseLink(fare, config.availableTickets)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FormattedMessage id={fallbackLink ? fallbackLinkLabel : config.ticketButtonTextId} />
        </a>
      </div>
    </div>
  );
}
MobileTicketPurchaseInformation.propTypes = {
  fares: PropTypes.arrayOf(fareShape),
  zones: PropTypes.arrayOf(PropTypes.string),
  fallbackLink: PropTypes.string,
  fallbackLinkLabel: PropTypes.string,
};
