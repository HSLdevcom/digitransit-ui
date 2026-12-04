import PropTypes from 'prop-types';
import { useRouter } from 'found';
import CanceledDepartures from './CanceledDepartures';
import './PatternWithCancellations.scss';
import { patternShape } from '../../../utils/shapes';
import EntityBadge from './EntityBadge';
import { PREFIX_TIMETABLE, routePagePath } from '../../../../shared/utils/path';

export default function PatternWithCancellations({ routeId, pattern, mode }) {
  const { router } = useRouter();

  const url = routePagePath(routeId, PREFIX_TIMETABLE, pattern.code);

  const handleClick = e => {
    e.preventDefault();
    e.stopPropagation();
    router.push(url);
  };

  return (
    <div className="pattern-column">
      <EntityBadge
        mode={mode}
        entity={{ __typename: 'Pattern', ...pattern }}
        handleClick={handleClick}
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
