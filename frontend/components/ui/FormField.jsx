import React from 'react';
import { AlertCircle } from 'lucide-react';

const FormField = ({
  label,
  id,
  type = 'text',
  value,
  onChange,
  onPaste,
  error,
  hint,
  required = false,
  disabled = false,
  autoComplete,
  placeholder,
  minLength,
  maxLength,
  unit,
  children,
}) => (
  <div>
    {label && (
      <label htmlFor={id} className="field-label">
        {label}
        {required && <span className="text-danger-text ml-1">*</span>}
      </label>
    )}
    <div className={unit ? 'flex items-center gap-2' : undefined}>
      {children || (
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          onPaste={onPaste}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          placeholder={placeholder}
          minLength={minLength}
          maxLength={maxLength}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="input"
        />
      )}
      {unit && <span className="text-13 text-muted shrink-0">{unit}</span>}
    </div>
    {hint && !error && <p className="field-hint">{hint}</p>}
    {error && (
      <p id={`${id}-error`} className="field-error">
        <AlertCircle size={12} />
        {error}
      </p>
    )}
  </div>
);

export default FormField;
