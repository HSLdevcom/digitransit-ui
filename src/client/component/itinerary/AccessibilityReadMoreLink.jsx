import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import { ExternalLink, Icon as HslIcon } from '@hsl-fi/icons';
import { TextLink } from '@hsl-fi/layout-primitives';
import styles from './AccessibilityReadMoreLink.module.scss';

/**
 * External link to further accessibility information.
 */
export default function AccessibilityReadMoreLink({ href }) {
  return (
    <TextLink size="m" href={href} target="_blank" rel="noreferrer">
      <span className={styles.content}>
        <FormattedMessage id="accessibility-levels-modal-read-more" />
        <HslIcon icon={ExternalLink} size="s" />
      </span>
    </TextLink>
  );
}

AccessibilityReadMoreLink.propTypes = { href: PropTypes.string.isRequired };
