import PropTypes from 'prop-types';
import { useEffect, useRef, useState } from 'react';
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

export default function ItineraryActions({ renderShareAction }) {
  const { formatMessage } = useIntl();
  const [manualCopyUrl, setManualCopyUrl] = useState(null);
  const linkInputRef = useRef(null);

  useEffect(() => {
    if (manualCopyUrl !== null) {
      linkInputRef.current?.focus();
    }
  }, [manualCopyUrl]);

  return (
    <div>
      <div className={styles.actions}>
        {renderShareAction && (
          <div className={styles.action}>{renderShareAction(setManualCopyUrl)}</div>
        )}
        <div className={cx(styles.action, styles['print-button'])}>
          <Button size="s" variant="secondary" expand onClick={printItinerary}>
            <FlexRow alignItems="center" gap="xs">
              <Icon icon={Print} size="s" color="accent" />
              {formatMessage({ id: 'print', defaultMessage: 'print' })}
            </FlexRow>
          </Button>
        </div>
      </div>
      {manualCopyUrl !== null && (
        <label className={styles['manual-copy']}>
          {formatMessage({ id: 'shared-itinerary-link-label' })}
          <input
            ref={linkInputRef}
            type="url"
            readOnly
            value={manualCopyUrl}
            onFocus={event => event.currentTarget.select()}
          />
        </label>
      )}
    </div>
  );
}

ItineraryActions.propTypes = { renderShareAction: PropTypes.func };
