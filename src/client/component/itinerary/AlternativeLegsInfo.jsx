import PropTypes from 'prop-types';
import cx from 'classnames';
import { FormattedMessage } from 'react-intl';
import Icon from '../Icon';
import { legShape } from '../../utils/shapes';
import { legTimeStr } from '../../utils/legUtils';

function RouteName({ leg }) {
  const { shortName } = leg.route;
  return (
    <>
      <span aria-hidden="true">{shortName}</span>
      <span className="sr-only">{shortName?.toLowerCase()}</span>
    </>
  );
}

RouteName.propTypes = { leg: legShape.isRequired };

function StartTime({ leg }) {
  return (
    <span className={cx({ realtime: leg.realTime })} style={{ fontWeight: 500 }}>
      {legTimeStr(leg.start)}
      {leg.realTime && (
        <span className="sr-only">
          <FormattedMessage id="realtime" />
        </span>
      )}
    </span>
  );
}

StartTime.propTypes = { leg: legShape.isRequired };

export default function AlternativeLegsInfo({ legs, showAlternativeLegs, toggle }) {
  const values = {
    leg1: <RouteName leg={legs[0]} />,
    startTime1: <StartTime leg={legs[0]} />,
    ...(legs.length > 1 && {
      leg2: <RouteName leg={legs[1]} />,
      startTime2: <StartTime leg={legs[1]} />,
    }),
  };

  const message =
    (showAlternativeLegs && (
      <FormattedMessage
        id="itinerary-hide-alternative-legs"
        defaultMessage="Hide alternative legs"
      />
    )) ||
    (legs.length > 1 ? (
      <FormattedMessage
        id="alternative-legs"
        values={values}
        defaultMessage="Also {leg1} at {startTime1} and {leg2} at {startTime2}"
      />
    ) : (
      <FormattedMessage
        id="alternative-legs-single"
        values={values}
        defaultMessage="Also {leg1} at {startTime1}"
      />
    ));

  return (
    <button
      type="button"
      aria-expanded={showAlternativeLegs}
      className={cx('alternative-legs-info-container', 'alternative-legs-clickable', {
        open: showAlternativeLegs,
      })}
      onClick={toggle}
    >
      <span className="alternative-legs-information">
        {message}
        <Icon img="icon_arrow-collapse--right" className="itinerary-search-icon" />
      </span>
    </button>
  );
}

AlternativeLegsInfo.propTypes = {
  legs: PropTypes.arrayOf(legShape).isRequired,
  showAlternativeLegs: PropTypes.bool.isRequired,
  toggle: PropTypes.func.isRequired,
};
