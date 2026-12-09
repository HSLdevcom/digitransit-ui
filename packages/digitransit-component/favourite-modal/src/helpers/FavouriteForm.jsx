import { useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { TextInput } from '@hsl-fi/form';
import { Button } from '@hsl-fi/layout-primitives';
import styles from './styles.module.scss';
import FavouriteIconTable, { toFavouriteIconId } from './FavouriteIconTable';

const NO_EDITS = {};

/**
 * Form body of the modal. It lives inside the dialog content, so the user's
 * edits are discarded when the dialog closes.
 */
export default function FavouriteForm({
  favourite,
  isEdit,
  autosuggestComponent,
  saveFavourite,
  cancelSelected,
  handleClose,
}) {
  const { formatMessage } = useIntl();
  const [edits, setEdits] = useState(NO_EDITS);
  const current = { ...favourite, ...edits };

  const canSave =
    !!current.selectedIconId && Number.isFinite(current.lat) && Number.isFinite(current.lon);

  const specifyName = event => {
    const { value } = event.target;
    setEdits(previous => ({ ...previous, name: value }));
  };

  const selectIcon = iconName => {
    setEdits(previous => ({ ...previous, selectedIconId: toFavouriteIconId(iconName) }));
  };

  const save = () => {
    if (!canSave) {
      return;
    }
    const { defaultName, ...rest } = current;
    saveFavourite({ ...rest, name: current.name || defaultName, type: 'place' });
    if (isEdit) {
      cancelSelected();
    } else {
      handleClose();
    }
  };

  const namePlaceholder = formatMessage({ id: 'input-placeholder' });

  return (
    <div className={styles.content}>
      <div className={styles.inputs}>
        <div>{autosuggestComponent}</div>
        <TextInput
          label={namePlaceholder}
          hideLabel
          placeholder={namePlaceholder}
          value={current.name || ''}
          onChange={specifyName}
        />
      </div>
      <fieldset className={styles.iconFieldset}>
        <legend className={styles.legend}>
          {formatMessage({ id: 'choose-icon' })}
          <span className={styles.srOnly}>{formatMessage({ id: 'required-text' })}</span>
        </legend>
        <FavouriteIconTable selectedIconId={current.selectedIconId} onSelect={selectIcon} />
      </fieldset>
      <div className={styles.buttons}>
        <Button
          variant="primary"
          size="l"
          expand
          disabled={!canSave}
          aria-label={
            canSave
              ? formatMessage({ id: 'save-place' })
              : formatMessage({ id: 'cannot-save-place' })
          }
          onClick={save}
        >
          {formatMessage({ id: 'save' })}
        </Button>
        <Button variant="secondary" size="l" expand onClick={isEdit ? cancelSelected : handleClose}>
          {formatMessage({ id: 'cancel' })}
        </Button>
      </div>
    </div>
  );
}

FavouriteForm.propTypes = {
  isEdit: PropTypes.bool.isRequired,
  saveFavourite: PropTypes.func.isRequired,
  cancelSelected: PropTypes.func.isRequired,
  handleClose: PropTypes.func.isRequired,
  autosuggestComponent: PropTypes.node.isRequired,
  favourite: PropTypes.shape({
    name: PropTypes.string,
    defaultName: PropTypes.string,
    selectedIconId: PropTypes.string,
    lat: PropTypes.number,
    lon: PropTypes.number,
  }),
};
