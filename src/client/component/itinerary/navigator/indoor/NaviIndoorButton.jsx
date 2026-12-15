import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import cx from 'classnames';
import Icon from '../../../Icon';
import { NaviCardType } from '../../../../../shared/utils/constants';

export default function NaviIndoorButton({ currentCard = NaviCardType.Default, setCurrentCard }) {
  return (
    <button
      type="button"
      className={cx('indoor-container-clickable', 'cursor-pointer')}
      onClick={e => {
        e.stopPropagation();
        setCurrentCard(
          currentCard === NaviCardType.Indoor ? NaviCardType.Default : NaviCardType.Indoor,
        );
      }}
    >
      {currentCard === NaviCardType.Indoor ? (
        <>
          <span className="indoor-arrow-icon">
            <Icon img="icon_arrow-collapse--right" className="open" />
          </span>
          <span className="indoor-text">
            <FormattedMessage id="itinerary-hide-indoor-route" defaultMessage="Hide indoor route" />
          </span>
        </>
      ) : (
        <>
          <span className="indoor-text">
            <FormattedMessage id="itinerary-indoor-route" defaultMessage="Indoor route" />
          </span>
          <span className="indoor-arrow-icon">
            <Icon img="icon_arrow-collapse--right" />
          </span>
        </>
      )}
    </button>
  );
}

NaviIndoorButton.propTypes = {
  currentCard: PropTypes.oneOf(Object.values(NaviCardType)),
  setCurrentCard: PropTypes.func.isRequired,
};
