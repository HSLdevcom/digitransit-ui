import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import Icon from '../../../Icon';
import {
  getIndoorTranslationId,
  getVerticalTransportationUseIconId,
} from '../../../../utils/indoorUtils';
import { IndoorStepType, VerticalDirection } from '../../../../../shared/utils/constants';
import ShowOnMapButton from '../../ShowOnMapButton';

export default function NaviIndoorStepInfo({ focusAction, type, verticalDirection, toLevelName }) {
  const indoorTranslationId = getIndoorTranslationId(type, verticalDirection, toLevelName);

  return (
    <div className="navi-indoor-step-info">
      <button type="button" className="navi-indoor-step-main" onClick={focusAction}>
        <Icon
          img={getVerticalTransportationUseIconId(verticalDirection, type, false)}
          className="navi-indoor-step-icon"
        />
        <span className="navi-indoor-step-text">
          <FormattedMessage
            id={indoorTranslationId}
            defaultMessage="Indoor step"
            values={{ toLevelName }}
          />
        </span>
      </button>
      <ShowOnMapButton target="" focusAction={focusAction} />
    </div>
  );
}

NaviIndoorStepInfo.propTypes = {
  focusAction: PropTypes.func.isRequired,
  type: PropTypes.oneOf(Object.values(IndoorStepType)).isRequired,
  verticalDirection: PropTypes.oneOf(Object.values(VerticalDirection)),
  toLevelName: PropTypes.string,
};
