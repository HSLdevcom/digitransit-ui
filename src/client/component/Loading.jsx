import PropTypes from 'prop-types';
import { Spinner } from '@hsl-fi/loading-indicators';
import SrMessage from './SrMessage';

const defaultMessage = <SrMessage id="loading" aria-busy="true" aria-live="polite" />;

export default function Loading({ children }) {
  return (
    <div className="loading-spinner-container">
      <Spinner />
      {children || defaultMessage}
    </div>
  );
}

Loading.propTypes = { children: PropTypes.node };
