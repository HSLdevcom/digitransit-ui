import PropTypes from 'prop-types';
import { useRouter } from 'found';
import cx from 'classnames';
import { Text } from '@hsl-fi/layout-primitives';
import Icon from '../../Icon';
import { entityShape } from '../../../utils/shapes';
import { PREFIX_TIMETABLE, routePagePath } from '../../../../shared/utils/path';

export default function EntityBadge({
  entity,
  mode,
  ariaLabel,
  className,
  isFavourite = false,
  isPattern = false,
  highlighted = false,
  disableOnClick = false,
}) {
  const { router } = useRouter();
  const { name } = entity;
  const url =
    isPattern && !entity.url && entity.route?.gtfsId
      ? routePagePath(entity.route.gtfsId, PREFIX_TIMETABLE, entity.code)
      : entity.url;

  const href = url ? router.createHref({ pathname: url }) : undefined;

  const handleClick = e => {
    e.preventDefault();
    e.stopPropagation();
    router.push(url);
  };

  const link = !isPattern ? (
    <a
      onClick={disableOnClick ? undefined : handleClick}
      href={href}
      className={cx(mode, { highlight: highlighted })}
    >
      <Text variant="routes-s-narrow" as="span" color="default">
        {name}
      </Text>
    </a>
  ) : (
    <a onClick={disableOnClick ? undefined : handleClick} href={href} className={mode}>
      <Text variant="routes-s-narrow" as="span" color="default">
        {entity.stops[0].name}
      </Text>
      <Icon img="icon_arrow-right-long" color="currentcolor" />
      <Text variant="routes-s-narrow" as="span" color="default">
        {entity.headsign || entity.stops?.at(-1).name}
      </Text>
    </a>
  );

  return (
    <div aria-label={ariaLabel} className={cx(['badge-container', mode, className])}>
      <div className="entity-name">{link}</div>
      {isFavourite && <Icon img="icon_my-place" className="fav-icon" />}
    </div>
  );
}

EntityBadge.propTypes = {
  entity: PropTypes.shape(entityShape).isRequired,
  mode: PropTypes.string,
  ariaLabel: PropTypes.string,
  className: PropTypes.string,
  isFavourite: PropTypes.bool,
  isPattern: PropTypes.bool,
  highlighted: PropTypes.bool,
  disableOnClick: PropTypes.bool,
};
