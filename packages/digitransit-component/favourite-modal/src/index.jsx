import PropTypes from 'prop-types';
import { useContext, useMemo } from 'react';
import { IntlContext, IntlProvider, useIntl } from 'react-intl';
import { Modal, ModalContent } from '@hsl-fi/dialog';
import translations, { hslfiLocales } from './helpers/translations';
import FavouriteForm from './helpers/FavouriteForm';
import styles from './helpers/styles.module.scss';

const noop = () => {};

function FavouriteModalContent({
  isModalOpen,
  handleClose,
  saveFavourite,
  cancelSelected,
  autosuggestComponent,
  favourite,
  onCloseAutoFocus,
}) {
  const { formatMessage, locale } = useIntl();
  const isEdit = favourite?.favouriteId !== undefined;

  return (
    <Modal
      open={isModalOpen}
      onOpenChange={open => {
        if (!open) {
          handleClose();
        }
      }}
    >
      <ModalContent
        lang={hslfiLocales[locale] ?? locale}
        title={formatMessage({ id: isEdit ? 'edit-place' : 'save-place' })}
        className={styles.modalContent}
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <FavouriteForm
          favourite={favourite}
          isEdit={isEdit}
          autosuggestComponent={autosuggestComponent}
          saveFavourite={saveFavourite}
          cancelSelected={cancelSelected}
          handleClose={handleClose}
        />
      </ModalContent>
    </Modal>
  );
}

const favouriteModalContentPropTypes = {
  /** Required. Whether the dialog is open.
   * @type {boolean} */
  isModalOpen: PropTypes.bool.isRequired,
  /** Required. Called when the dialog is closed without saving.
   * @type {function} */
  handleClose: PropTypes.func.isRequired,
  /** Required. Called with the favourite when the user saves it.
   * @type {function} */
  saveFavourite: PropTypes.func.isRequired,
  /** Optional, but needed when editing (favourite has a favouriteId): called
   * after saving and when the user presses Cancel, typically to return to the
   * favourites list. Not used when adding a new favourite.
   * @type {function} */
  cancelSelected: PropTypes.func,
  /** Autosuggest component for searching the location of the favourite.
   * @type {node} */
  autosuggestComponent: PropTypes.node.isRequired,
  /** Optional. Object to prefill the dialog. Having a favouriteId puts the
   * dialog in edit mode.
   * @type {object}
   * @property {string} type
   * @property {string} address
   * @property {string} gtfsId
   * @property {string} gid
   * @property {number} lat
   * @property {number} lon
   * @property {string} name
   * @property {string} selectedIconId
   * @property {string} favouriteId
   * @property {string} layer
   * @property {string} defaultName
   */
  favourite: PropTypes.shape({
    type: PropTypes.string,
    address: PropTypes.string,
    gtfsId: PropTypes.string,
    gid: PropTypes.string,
    lat: PropTypes.number,
    lon: PropTypes.number,
    name: PropTypes.string,
    selectedIconId: PropTypes.string,
    favouriteId: PropTypes.string,
    layer: PropTypes.string,
    defaultName: PropTypes.string,
  }),
  /** Optional. Called when the dialog has closed and focus is about to move.
   * The dialog has no trigger element, so use this to return focus to the
   * element that opened it.
   * @type {function} */
  onCloseAutoFocus: PropTypes.func,
};

FavouriteModalContent.propTypes = favouriteModalContentPropTypes;

/**
 * A dialog for adding a new favourite place or editing an existing one,
 * built on the HSL design system's Modal. Colors, typography and the
 * mobile/desktop layout are handled by the design system, so the dialog
 * follows the active deployment's theme.
 *
 * @example
 * <FavouriteModal
 *   isModalOpen={modalOpen}
 *   handleClose={handleClose}
 *   saveFavourite={onSaveFavourite}
 *   favourite={favourite}
 *   lang={lang}
 *   autosuggestComponent={
 *     <AutoSuggest
 *       sources={['History', 'Datasource']}
 *       targets={['Locations', 'CurrentPosition']}
 *       id="favourite"
 *       autoFocus={false}
 *       placeholder="search-address-or-place"
 *       value={favourite.address || ''}
 *       selectHandler={setLocationProperties}
 *       lang={lang}
 *     />
 *   }
 * />
 */
export default function FavouriteModal({
  isModalOpen,
  handleClose,
  saveFavourite,
  cancelSelected = noop,
  autosuggestComponent,
  favourite = null,
  lang = 'fi',
  onCloseAutoFocus,
}) {
  const parentMessages = useContext(IntlContext)?.messages;
  const packageMessages = translations[lang]?.translation;
  const messages = useMemo(
    () => ({ ...parentMessages, ...packageMessages }),
    [parentMessages, packageMessages],
  );

  return (
    <IntlProvider locale={lang} messages={messages}>
      <FavouriteModalContent
        isModalOpen={isModalOpen}
        handleClose={handleClose}
        saveFavourite={saveFavourite}
        cancelSelected={cancelSelected}
        autosuggestComponent={autosuggestComponent}
        favourite={favourite}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    </IntlProvider>
  );
}

FavouriteModal.propTypes = {
  ...favouriteModalContentPropTypes,
  /** Optional. Language, fi, en or sv. Defaults to fi.
   * @type {string} */
  lang: PropTypes.string,
};
