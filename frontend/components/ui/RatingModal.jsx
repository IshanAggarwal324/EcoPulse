import React, { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import Modal from '../kit/Modal';
import Button from '../kit/Button';

const MAX_COMMENT = 500;

const RatingModal = ({ open, onClose, onSubmit, tradeTxHash, ratedWallet, listingId }) => {
  const [score, setScore] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setScore(0);
      setHover(0);
      setComment('');
      setError('');
      setSubmitting(false);
    }
  }, [open]);

  if (!open) return null;

  const submit = async () => {
    setError('');
    if (!score || score < 1 || score > 5) {
      setError('Please select a star rating');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        score,
        comment: comment.slice(0, MAX_COMMENT),
        tradeTxHash,
        ratedWallet,
        listingId,
      });
      onClose();
    } catch (e) {
      setError(e?.message || 'Failed to submit rating');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      busy={submitting}
      title="Rate this seller"
      description="Share your experience after a verified trade."
      footer={(
        <>
          <Button onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button variant="primary" onClick={submit} loading={submitting}>Submit rating</Button>
        </>
      )}
    >
      <div className="flex gap-1 mb-3" role="group" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(0)}
            onClick={() => setScore(i)}
            className="btn btn-ghost btn-icon"
            aria-label={`${i} star${i === 1 ? '' : 's'}`}
            aria-pressed={score === i}
          >
            <Star size={24} className={(hover || score) >= i ? 'text-warning fill-warning' : 'text-line-strong'} />
          </button>
        ))}
      </div>

      <label htmlFor="rating-comment" className="field-label">Comment (optional)</label>
      <textarea
        id="rating-comment"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={MAX_COMMENT}
        className="input"
        rows={3}
      />
      <p className="field-hint text-right">{comment.length}/{MAX_COMMENT}</p>
      {error && <p role="alert" className="field-error">{error}</p>}
    </Modal>
  );
};

export default RatingModal;
