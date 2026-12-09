import PropTypes from 'prop-types';
import cx from 'classnames';
import { useIntl } from 'react-intl';
import Icon from '@digitransit-component/digitransit-component-icon';
import styles from './styles.module.scss';

export const FAVOURITE_ICON_NAMES = ['place', 'home', 'work', 'sport', 'school', 'shopping'];

export const toFavouriteIconId = name => `icon-icon_${name}`;

/** Icon picker: one toggle button per favourite icon. */
export default function FavouriteIconTable({ selectedIconId = '', onSelect }) {
  const { formatMessage } = useIntl();

  return (
    <div className={styles.iconTable}>
      {FAVOURITE_ICON_NAMES.map(name => {
        const selected = selectedIconId === toFavouriteIconId(name);
        return (
          <button
            key={name}
            type="button"
            className={cx(styles.iconButton, styles[name], { [styles.selected]: selected })}
            aria-pressed={selected}
            aria-label={formatMessage({ id: name })}
            onClick={() => onSelect(name)}
          >
            <Icon img={name} color="currentColor" />
          </button>
        );
      })}
    </div>
  );
}

FavouriteIconTable.propTypes = {
  onSelect: PropTypes.func.isRequired,
  selectedIconId: PropTypes.string,
};
