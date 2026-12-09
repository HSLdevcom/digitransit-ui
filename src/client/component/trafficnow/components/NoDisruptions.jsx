import { useIntl } from 'react-intl';
import { Illustration, IllustrationEmptyGeneral } from '@hsl-fi/assets';
import { NotificationView } from '@hsl-fi/notifications';
import Icon from '../../Icon';
import getAssetUrl from '../../../assets/assetUrl';
import { useBreakpoint } from '../../../hooks/BreakpointContext';
import { useConfigContext } from '../../../hooks/ConfigContext';

export default function NoDisruptions() {
  const { formatMessage } = useIntl();
  const mobile = useBreakpoint() !== 'large';
  const { iconModeSet, notFoundGraphic, colors } = useConfigContext();
  const logo = getAssetUrl(notFoundGraphic);

  let illustration;
  if (iconModeSet === 'hsl') {
    illustration = (
      <Illustration size={mobile ? 's' : 'm'}>
        <IllustrationEmptyGeneral />
      </Illustration>
    );
  } else if (logo) {
    illustration = <img src={logo} aria-hidden="true" alt="" />;
  } else {
    illustration = <Icon img="icon_three-dots" color={colors.primary} width={4} height={4} />;
  }

  return (
    <div className="disruptions-empty">
      <NotificationView
        illustration={illustration}
        heading={formatMessage(
          { id: 'disruptions-found-amount', defaultMessage: 'No disruptions found' },
          { amount: 0 },
        )}
        headingLevel={3}
        description={formatMessage({
          id: 'disruptions-change-filters',
          defaultMessage: 'Please try again with different filters',
        })}
      />
    </div>
  );
}
