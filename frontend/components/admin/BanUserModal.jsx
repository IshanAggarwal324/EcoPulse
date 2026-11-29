import React, { useState, useEffect } from 'react';
import Modal from '../kit/Modal';
import Button from '../kit/Button';

const BanUserModal = ({ open, user, loading, onClose, onConfirm }) => {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setTouched(false);
    }
  }, [open, user?._id]);

  if (!open || !user) return null;

  const trimmed = reason.trim();
  const invalid = touched && trimmed.length === 0;

  const handleSubmit = (e) => {
    e?.preventDefault();
    setTouched(true);
    if (trimmed.length === 0) return;
    onConfirm(trimmed);
  };

  return (
    <Modal
      open
      onClose={onClose}
      busy={loading}
      title="Ban user"
      footer={(
        <>
          <Button onClick={onClose} disabled={loading}>Cancel</Button>
          <Button type="submit" form="ban-user-form" variant="danger" loading={loading}>Ban user</Button>
        </>
      )}
    >
      <form id="ban-user-form" onSubmit={handleSubmit}>
        <p className="text-sm text-secondary">
          Banning <span className="font-semibold text-fg">{user.name}</span>
        </p>
        <p className="text-xs text-muted mb-3 break-all">{user.email}</p>

        <label htmlFor="banReason" className="field-label">
          Reason <span className="text-danger-text">*</span>
        </label>
        <textarea
          id="banReason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onBlur={() => setTouched(true)}
          disabled={loading}
          rows={3}
          placeholder="e.g. Violated trading terms on multiple occasions"
          aria-invalid={invalid}
          className="input"
        />
        {invalid && <p className="field-error">A reason is required to ban this user.</p>}
      </form>
    </Modal>
  );
};

export default React.memo(BanUserModal);
