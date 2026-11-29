import React from 'react';
import Modal from '../kit/Modal';
import Button from '../kit/Button';

const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  children,
}) => {
  if (!open) return null;

  return (
    <Modal
      open
      onClose={onCancel}
      busy={loading}
      title={title}
      description={description}
      footer={(
        <>
          <Button onClick={onCancel} disabled={loading}>{cancelLabel}</Button>
          <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      )}
    >
      {children}
    </Modal>
  );
};

export default ConfirmDialog;
