import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Skeleton } from '@hsl-fi/loading-indicators';
import NearYouButton from './NearYouButton';
import { isKeyboardSelectionEvent } from './utils';
import styles from './styles.module.scss';

const MODAL_FONT_WEIGHT = 325;

/** Keyboard and pointer accessible link-like button for one transport mode */
export default function ModeButton({
  mode,
  modeSet,
  colors,
  withAlert,
  loading,
  horizontal,
  inModal,
  onActivate,
  linkRef = undefined,
}) {
  const { formatMessage } = useIntl();

  const buttonProps = {
    mode,
    modeSet,
    colors,
    withAlert,
    boxed: inModal || horizontal, // squared icon or interior only
  };

  if (inModal) {
    const titleKey = modeSet === 'hsl' && mode === 'rail' ? 'rail_local' : `${mode}_short`;
    buttonProps.title = formatMessage({ id: titleKey });
    buttonProps.titleWeight = MODAL_FONT_WEIGHT;
    buttonProps.withArrow = true;
    buttonProps.margin = '0';
    buttonProps.padding = '6px';
  } else {
    buttonProps.withBorder = true;
    if (!horizontal) {
      buttonProps.title = formatMessage({ id: mode });
    }
  }

  return (
    <div
      ref={linkRef}
      className={styles['mode-button']}
      aria-label={formatMessage({ id: mode })}
      role="link"
      tabIndex="0"
      onClick={() => onActivate()}
      onKeyDown={e => {
        if (isKeyboardSelectionEvent(e)) {
          onActivate(e);
        }
      }}
    >
      <div className={styles['skeleton-host']}>
        <NearYouButton {...buttonProps} />
        {loading && <Skeleton variant="expanding" className={styles.skeleton} />}
      </div>
    </div>
  );
}

ModeButton.propTypes = {
  mode: PropTypes.string.isRequired,
  modeSet: PropTypes.string.isRequired,
  colors: PropTypes.objectOf(PropTypes.string).isRequired,
  withAlert: PropTypes.bool.isRequired,
  loading: PropTypes.bool.isRequired,
  horizontal: PropTypes.bool.isRequired,
  inModal: PropTypes.bool.isRequired,
  onActivate: PropTypes.func.isRequired,
  linkRef: PropTypes.shape({ current: PropTypes.instanceOf(Element) }),
};
