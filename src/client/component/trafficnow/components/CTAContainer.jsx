import { Link, useRouter } from 'found';
import { Text } from '@hsl-fi/layout-primitives';
import { Icon, ArrowLeft } from '@hsl-fi/icons';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import cx from 'classnames';

export default function CTAContainer({ isMobile = false }) {
  const { formatMessage } = useIntl();
  const { router, match } = useRouter();

  // Pop the history when there is an earlier in-app entry so that going back does not grow it
  const goBack = e => {
    if (match.location.index > 0) {
      e.preventDefault();
      router.go(-1);
    }
  };
  return (
    <div
      className={cx('detail-view__cta-container', {
        'detail-view__cta-container--mobile': isMobile,
      })}
    >
      <Link to="/liikenne" replace onClick={goBack}>
        <Icon icon={ArrowLeft} color="accent" size="s" />
        <Text variant="cta-small" color="default">
          {formatMessage({ id: 'traffic-now_go-back' })}
        </Text>
        <div />
      </Link>
    </div>
  );
}

CTAContainer.propTypes = { isMobile: PropTypes.bool };
