import PropTypes from 'prop-types';
import CanceledDepartures from './CanceledDepartures';
import './PatternWithCancellations.scss';
import { patternShape } from '../../../utils/shapes';
import EntityBadge from './EntityBadge';

export default function PatternWithCancellations({ routeId, pattern, mode }) {
  return (
    <div className="pattern-column">
      <EntityBadge
        mode={mode}
        entity={{ __typename: 'Pattern', ...pattern, route: { ...pattern.route, gtfsId: routeId } }}
        isPattern
      />
      <CanceledDepartures patterns={[pattern]} />
    </div>
  );
}

PatternWithCancellations.propTypes = {
  routeId: PropTypes.string.isRequired,
  pattern: patternShape.isRequired,
  mode: PropTypes.string,
};
