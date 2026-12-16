import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { useConfigContext } from '../../hooks/ConfigContext';
import ExternalLink from '../ExternalLink';
import {
  getFaresFromLegs,
  shouldShowFareInfo,
  shouldShowMobilePurchaseInfo,
} from '../../utils/fareUtils';
import { getZones, isTaxiLeg } from '../../utils/legUtils';
import localizedUrl from '../../utils/urlUtils';
import { itineraryShape } from '../../utils/shapes';
import { FareInfo } from './FareInfo';
import MobileTicketPurchaseInformation from './MobileTicketPurchaseInformation';
import { hasUsableFares } from './useSharedItineraryFares';

function TicketStatus({ messageId, href, linkLabel = 'ticket-information', role = 'status' }) {
  return (
    <div className="itinerary-ticket-information" role={role}>
      <p>
        <FormattedMessage id={messageId} />
      </p>
      {href && (
        <ExternalLink href={href}>
          <FormattedMessage id={linkLabel} />
        </ExternalLink>
      )}
    </div>
  );
}

TicketStatus.propTypes = {
  messageId: PropTypes.string.isRequired,
  href: PropTypes.string,
  linkLabel: PropTypes.string,
  role: PropTypes.string,
};

export default function SharedItineraryTicketInformation({ itinerary, isMobile, result }) {
  const config = useConfigContext();
  const intl = useIntl();
  const ticketableLegs = itinerary.legs.some(
    leg => leg.transitLeg && leg.route && !isTaxiLeg(leg),
  );
  const enabled = ticketableLegs && shouldShowFareInfo(config, itinerary.legs);
  const informationLink = localizedUrl(config.ticketLink, intl.locale);
  const ticketLink = informationLink || localizedUrl(config.navigatorTicketLink, intl.locale);
  const linkLabel = informationLink
    ? 'ticket-information'
    : config.ticketButtonTextId || 'navigation-ticket';

  if (!enabled) {
    return null;
  }
  if (result.snapshot.itinerary !== itinerary || result.status === 'loading') {
    return (
      <TicketStatus
        messageId="shared-itinerary-fares-checking"
        href={ticketLink}
        linkLabel={linkLabel}
      />
    );
  }

  const current = result.status === 'ready';
  const legs = itinerary.legs.map(leg => {
    const fareProducts = current ? result.faresByLegId.get(leg.legId) : leg.fareProducts;
    return {
      ...leg,
      fareProducts: leg.route && hasUsableFares({ fareProducts }) ? fareProducts : [],
    };
  });
  const fares = getFaresFromLegs(legs, config);
  if (
    !fares ||
    fares.length === 0 ||
    (!current && !fares.some(fare => !fare.isUnknown)) ||
    !shouldShowFareInfo(config, legs, fares)
  ) {
    return (
      <TicketStatus
        messageId="shared-itinerary-fares-unavailable"
        href={ticketLink}
        linkLabel={linkLabel}
      />
    );
  }

  const savedMobileTicket =
    !current && ticketLink && shouldShowMobilePurchaseInfo(config, legs, fares, isMobile);
  return (
    <>
      {savedMobileTicket ? (
        <MobileTicketPurchaseInformation
          fares={fares}
          zones={getZones(legs)}
          fallbackLink={ticketLink}
          fallbackLinkLabel={linkLabel}
        />
      ) : (
        <FareInfo config={config} legs={legs} fares={fares} isMobile={current && isMobile} />
      )}
      {!current && !savedMobileTicket && !informationLink && ticketLink && (
        <ExternalLink href={ticketLink}>
          <FormattedMessage id={linkLabel} />
        </ExternalLink>
      )}
      {current && fares.some(fare => fare.isUnknown) && (
        <TicketStatus
          messageId="shared-itinerary-fares-partial"
          href={ticketLink}
          linkLabel={linkLabel}
          role="note"
        />
      )}
    </>
  );
}

SharedItineraryTicketInformation.propTypes = {
  itinerary: itineraryShape.isRequired,
  isMobile: PropTypes.bool.isRequired,
  result: PropTypes.shape({
    snapshot: PropTypes.shape({ itinerary: itineraryShape.isRequired }).isRequired,
    status: PropTypes.oneOf(['loading', 'ready', 'unavailable']).isRequired,
    faresByLegId: PropTypes.instanceOf(Map),
  }).isRequired,
};
