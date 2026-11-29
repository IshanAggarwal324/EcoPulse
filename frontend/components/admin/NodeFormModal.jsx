import React, { useState, useEffect } from 'react';
import Modal from '../kit/Modal';
import Button from '../kit/Button';
import {
  NODE_TYPE_LABELS,
  SOURCE_TYPE_LABELS,
} from '../../utils/adminFormat';

const NODE_TYPES = Object.entries(NODE_TYPE_LABELS);
const SOURCE_TYPES = Object.entries(SOURCE_TYPE_LABELS);
const STATUSES = [
  ['active', 'Active'],
  ['inactive', 'Inactive'],
  ['maintenance', 'Maintenance'],
  ['failed', 'Failed'],
];

const EMPTY = {
  name: '',
  nodeType: 'producer',
  sourceType: 'solar',
  status: 'active',
  location: '',
  lat: '',
  lng: '',
  userId: '',
};

const inputClass = 'input';
const selectClass = 'input';
const labelClass = 'field-label';

const NodeFormModal = ({ open, node, loading, onClose, onSubmit }) => {
  const isEdit = !!node;
  const [values, setValues] = useState(EMPTY);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setTouched(false);
      if (node) {
        setValues({
          name: node.name || '',
          nodeType: node.nodeType || 'producer',
          sourceType: node.sourceType || 'solar',
          status: node.status || 'active',
          location: node.location || '',
          lat: node.coordinates?.lat ?? '',
          lng: node.coordinates?.lng ?? '',
          userId: '',
        });
      } else {
        setValues(EMPTY);
      }
    }
  }, [open, node]);

  if (!open) return null;

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));
  const nameInvalid = touched && !values.name.trim();

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (!values.name.trim()) return;

    const payload = {
      name: values.name.trim(),
      nodeType: values.nodeType,
      sourceType: values.sourceType,
      status: values.status,
      location: values.location.trim() || undefined,
      // Backend normalizes + range-validates; both empty clears coordinates.
      coordinates: {
        lat: values.lat.trim() === '' ? '' : Number(values.lat),
        lng: values.lng.trim() === '' ? '' : Number(values.lng),
      },
    };
    if (!isEdit && values.userId.trim()) {
      payload.userId = values.userId.trim();
    }
    onSubmit(payload);
  };

  return (
    <Modal
      open
      onClose={onClose}
      busy={loading}
      title={isEdit ? 'Edit node' : 'Create node'}
      className="max-w-lg"
      footer={(
        <>
          <Button onClick={onClose} disabled={loading}>Cancel</Button>
          <Button type="submit" form="node-form" variant="primary" loading={loading}>
            {isEdit ? 'Save changes' : 'Create node'}
          </Button>
        </>
      )}
    >
        <form id="node-form" onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className={labelClass} htmlFor="nodeName">
              Name <span className="text-danger-text">*</span>
            </label>
            <input
              id="nodeName"
              value={values.name}
              onChange={set('name')}
              disabled={loading}
              autoFocus
              placeholder="e.g. Rooftop Solar Array A"
              className={inputClass}
              aria-invalid={nameInvalid}
            />
            {nameInvalid && <p className="field-error">Name is required.</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="nodeType">Node type</label>
              <select id="nodeType" value={values.nodeType} onChange={set('nodeType')} disabled={loading} className={selectClass}>
                {NODE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="sourceType">Source type</label>
              <select id="sourceType" value={values.sourceType} onChange={set('sourceType')} disabled={loading} className={selectClass}>
                {SOURCE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="nodeStatus">Status</label>
            <select id="nodeStatus" value={values.status} onChange={set('status')} disabled={loading} className={selectClass}>
              {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>

          <div>
            <label className={labelClass} htmlFor="nodeLocation">Location</label>
            <input
              id="nodeLocation"
              value={values.location}
              onChange={set('location')}
              disabled={loading}
              placeholder="e.g. Building B, Roof"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="nodeLat">Latitude</label>
              <input
                id="nodeLat"
                type="number"
                step="any"
                inputMode="decimal"
                value={values.lat}
                onChange={set('lat')}
                disabled={loading}
                placeholder="-90 to 90"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="nodeLng">Longitude</label>
              <input
                id="nodeLng"
                type="number"
                step="any"
                inputMode="decimal"
                value={values.lng}
                onChange={set('lng')}
                disabled={loading}
                placeholder="-180 to 180"
                className={inputClass}
              />
            </div>
          </div>
          <p className="field-hint">Optional. Required for the live grid map.</p>

          {!isEdit && (
            <div>
              <label className={labelClass} htmlFor="nodeOwner">Owner user ID (optional)</label>
              <input
                id="nodeOwner"
                value={values.userId}
                onChange={set('userId')}
                disabled={loading}
                placeholder="Defaults to your account"
                className="input font-mono"
              />
              <p className="text-xs text-muted mt-1">Leave blank to assign to yourself.</p>
            </div>
          )}
        </form>
    </Modal>
  );
};

export default React.memo(NodeFormModal);
