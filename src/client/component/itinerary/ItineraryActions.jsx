import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import cx from 'classnames';
import { Icon, Print } from '@hsl-fi/icons';
import { Button, FlexRow } from '@hsl-fi/layout-primitives';
import { addAnalyticsEvent } from '../../../shared/utils/analyticsUtils';
import styles from './ItineraryActions.module.scss';

const printItinerary = e => {
  e.stopPropagation();
  addAnalyticsEvent({
    event: 'sendMatomoEvent',
    category: 'Itinerary',
    action: 'Print',
    name: null,
  });
  window.print();
};

export default function ItineraryActions({ shareAction }) {
  const { formatMessage } = useIntl();

  return (
    <div className={styles.actions}>
      {shareAction && <div className={styles.action}>{shareAction}</div>}
      <div className={cx(styles.action, styles['print-button'])}>
        <Button size="s" variant="secondary" expand onClick={printItinerary}>
          <FlexRow alignItems="center" gap="xs">
            <Icon icon={Print} size="s" color="accent" />
            {formatMessage({ id: 'print', defaultMessage: 'print' })}
          </FlexRow>
        </Button>
      </div>
    </div>
  );
}

ItineraryActions.propTypes = { shareAction: PropTypes.node };
