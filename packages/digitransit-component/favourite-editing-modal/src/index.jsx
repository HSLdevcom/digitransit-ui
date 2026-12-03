import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { IntlContext, IntlProvider, useIntl } from 'react-intl';
import { DragDropProvider } from '@dnd-kit/react';
import isEmpty from 'lodash/isEmpty';
import isEqual from 'lodash/isEqual';
import omit from 'lodash/omit';
import { Spinner } from '@hsl-fi/loading-indicators';
import { Modal, ModalContent } from '@hsl-fi/dialog';
import DialogModal from '@digitransit-component/digitransit-component-dialog-modal';
import FavouriteListItem from './helpers/FavouriteListItem';
import translations, { hslfiLocales } from './helpers/translations';
import styles from './helpers/styles.module.scss';

function FavouriteEditingModalContent({
  isModalOpen,
  handleClose,
  updateFavourites,
  deleteFavourite,
  onEditSelected,
  favourites,
  isLoading,
  onCloseAutoFocus,
}) {
  const { formatMessage, locale } = useIntl();
  const [source, setSource] = useState(favourites);
  const [reordered, setReordered] = useState(null);
  const [selectedFavourite, setSelectedFavourite] = useState(null);
  const previousFavourites = useRef(favourites);

  // Drop the local order when the favourites change from outside
  if (!isEqual(source, favourites)) {
    setSource(favourites);
    setReordered(null);
  }
  const items = reordered || favourites;

  useEffect(() => {
    if (
      previousFavourites.current !== favourites &&
      !isEqual(previousFavourites.current, favourites) &&
      isEmpty(favourites)
    ) {
      handleClose();
    }
    previousFavourites.current = favourites;
  }, [favourites, handleClose]);

  const move = (index, direction) => {
    const copy = [...items];
    [copy[index], copy[index + direction]] = [copy[index + direction], copy[index]];
    setReordered(copy);
  };

  const onDragEnd = event => {
    if (event.canceled) {
      return;
    }
    const { initialIndex, index } = event.operation.source?.sortable || {};
    if (initialIndex === undefined || initialIndex === index) {
      return;
    }
    const copy = [...items];
    const [moved] = copy.splice(initialIndex, 1);
    copy.splice(index, 0, moved);
    setReordered(copy);
  };

  const closeModal = () => {
    handleClose();
    const omitted = items.map(item => omit(item, ['chosen', 'selected']));
    if (!isEqual(omitted, favourites)) {
      updateFavourites(omitted);
    }
  };

  const closeDeleteDialog = () => setSelectedFavourite(null);

  return (
    <>
      <DialogModal
        headerText={formatMessage({ id: 'delete-place-header' })}
        handleClose={closeDeleteDialog}
        isModalOpen={selectedFavourite !== null}
        dialogContent={
          selectedFavourite ? `${selectedFavourite.name}: ${selectedFavourite.address}` : ''
        }
        primaryButtonText={formatMessage({ id: 'delete' })}
        primaryButtonOnClick={() => {
          deleteFavourite(selectedFavourite);
          closeDeleteDialog();
        }}
        secondaryButtonText={formatMessage({ id: 'cancel' })}
        secondaryButtonOnClick={closeDeleteDialog}
        lang={locale}
      />
      <Modal
        open={isModalOpen && selectedFavourite === null}
        onOpenChange={open => {
          if (!open) {
            closeModal();
          }
        }}
      >
        <ModalContent
          lang={hslfiLocales[locale] ?? locale}
          title={formatMessage({ id: 'edit-places' })}
          className={styles.modalContent}
          aria-describedby={undefined}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          <div className={styles.listContainer}>
            <DragDropProvider onDragEnd={onDragEnd}>
              <ul className={styles.list}>
                {items.map((favourite, index) => (
                  <FavouriteListItem
                    key={favourite.favouriteId}
                    index={index}
                    favourite={favourite}
                    onMoveUp={index > 0 ? () => move(index, -1) : null}
                    onMoveDown={index < items.length - 1 ? () => move(index, 1) : null}
                    onEdit={() => onEditSelected(favourite)}
                    onDelete={() => setSelectedFavourite(favourite)}
                  />
                ))}
              </ul>
            </DragDropProvider>
            {isLoading && (
              <div className={styles.overlay}>
                <Spinner />
              </div>
            )}
          </div>
        </ModalContent>
      </Modal>
    </>
  );
}

const favouriteEditingModalContentPropTypes = {
  /** Required. Whether the dialog is open.
   * @type {boolean} */
  isModalOpen: PropTypes.bool.isRequired,
  /** Required. Close modal.
   * @type {function} */
  handleClose: PropTypes.func.isRequired,
  /** Required. Called with the reordered favourites when the dialog is closed.
   * @type {function} */
  updateFavourites: PropTypes.func.isRequired,
  /** Required. Called with the favourite the user confirmed deleting.
   * @type {function} */
  deleteFavourite: PropTypes.func.isRequired,
  /** Required. Function that takes selected favourite object as parameter.
   * @type {function} */
  onEditSelected: PropTypes.func.isRequired,
  /** Required. Whether a save is in progress; shows a spinner over the list.
   * @type {boolean} */
  isLoading: PropTypes.bool.isRequired,
  /** Required.
   * @type {array<object>}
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
   */
  favourites: PropTypes.arrayOf(
    PropTypes.shape({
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
    }),
  ).isRequired,
  /** Optional. Called when the dialog has closed and focus is about to move.
   * The dialog has no trigger element, so use this to return focus to the
   * element that opened it.
   * @type {function} */
  onCloseAutoFocus: PropTypes.func,
};

FavouriteEditingModalContent.propTypes = favouriteEditingModalContentPropTypes;

/**
 * A dialog for reordering, editing and deleting favourite places, built on
 * the HSL design system's Modal. Colors, typography and the mobile/desktop
 * layout are handled by the design system, so the dialog follows the active
 * deployment's theme.
 *
 * @example
 * <FavouriteEditingModal
 *   isModalOpen={modalOpen}
 *   handleClose={handleClose}
 *   favourites={favourites}
 *   updateFavourites={onUpdateFavourites}
 *   deleteFavourite={onDeleteFavourite}
 *   onEditSelected={onEditSelected}
 *   isLoading={false}
 *   lang="fi"
 * />
 */
export default function FavouriteEditingModal({
  isModalOpen,
  handleClose,
  updateFavourites,
  deleteFavourite,
  onEditSelected,
  favourites,
  isLoading,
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
      <FavouriteEditingModalContent
        isModalOpen={isModalOpen}
        handleClose={handleClose}
        updateFavourites={updateFavourites}
        deleteFavourite={deleteFavourite}
        onEditSelected={onEditSelected}
        favourites={favourites}
        isLoading={isLoading}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    </IntlProvider>
  );
}

FavouriteEditingModal.propTypes = {
  ...favouriteEditingModalContentPropTypes,
  /** Optional. Language, fi, en or sv. Defaults to fi.
   * @type {string} */
  lang: PropTypes.string,
};
