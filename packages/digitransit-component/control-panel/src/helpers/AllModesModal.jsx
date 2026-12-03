import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Modal, ModalContent } from '@hsl-fi/dialog';
import { Text } from '@hsl-fi/layout-primitives';
import styles from './styles.module.scss';
import { hslfiLocales } from './translations';

export default function AllModesModal({ modalOpen, closeModal, children }) {
  const { formatMessage, locale } = useIntl();

  return (
    <Modal
      open={modalOpen}
      onOpenChange={open => {
        if (!open) {
          closeModal();
        }
      }}
    >
      <ModalContent
        lang={hslfiLocales[locale] ?? locale}
        title={formatMessage({ id: 'title' })}
        description={
          <Text variant="paragraph-small" fixedSize="desktop" color="default">
            {formatMessage({ id: 'description' })}
          </Text>
        }
        buttons={[
          { children: formatMessage({ id: 'close' }), variant: 'primary', onClick: closeModal },
        ]}
      >
        <div className={`${styles['near-you-container']} ${styles['modal-rows']}`}>
          <div className={styles['near-you-buttons-container-wide']}>{children}</div>
        </div>
      </ModalContent>
    </Modal>
  );
}

AllModesModal.propTypes = {
  modalOpen: PropTypes.bool.isRequired,
  closeModal: PropTypes.func.isRequired,
  children: PropTypes.arrayOf(PropTypes.node).isRequired,
};
