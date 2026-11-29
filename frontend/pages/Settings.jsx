import React, { useState, useEffect } from 'react';
import Button from '../components/kit/Button';
import { Empty, SkeletonRows } from '../components/kit/States';
import SectionTitle from '../components/ui/SectionTitle';
import FormField from '../components/ui/FormField';
import WalletLinkCard from '../components/settings/WalletLinkCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { anomalyApi } from '../utils/api';
import {
  validateName,
  validatePassword,
  validatePasswordStrength,
} from '../utils/validation';

const Settings = () => {
  const { user, updateProfile, updatePassword, logout } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState({
    name: '',
    emailNotifications: true,
    gridAlerts: true,
    energyUnit: 'kWh',
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [profileErrors, setProfileErrors] = useState({});
  const [passwordErrors, setPasswordErrors] = useState({});
  const [profileError, setProfileError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [anomalies, setAnomalies] = useState([]);
  const [anomaliesLoading, setAnomaliesLoading] = useState(false);
  const [anomaliesError, setAnomaliesError] = useState('');

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || '',
        emailNotifications: user.preferences?.emailNotifications ?? true,
        gridAlerts: user.preferences?.gridAlerts ?? true,
        energyUnit: user.preferences?.energyUnit || 'kWh',
      });
    }
  }, [user]);

  // Module 4.1 — ML meter-anomaly feed. Only loaded when the user has opted
  // into grid alerts. Failures are non-fatal (shown inline, never crash the page).
  useEffect(() => {
    let cancelled = false;
    async function loadAnomalies() {
      if (!user || !profile.gridAlerts) {
        setAnomalies([]);
        return;
      }
      setAnomaliesLoading(true);
      setAnomaliesError('');
      try {
        const data = await anomalyApi.list({ days: 14 });
        if (cancelled) return;
        const rows = Array.isArray(data.flagged)
          ? data.flagged
          : (data.results || []).flatMap((r) => r.flagged || []);
        setAnomalies(rows.slice(0, 20));
      } catch (err) {
        if (!cancelled) setAnomaliesError(err?.message || 'Unable to load anomaly alerts');
      } finally {
        if (!cancelled) setAnomaliesLoading(false);
      }
    }
    loadAnomalies();
    return () => {
      cancelled = true;
    };
  }, [user, profile.gridAlerts]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError('');

    // Module 8.4 — walletAddress is no longer editable here; it is bound via the
    // signed WalletLinkCard flow. Only name + preferences are submitted.
    const errors = {};
    const nameErr = validateName(profile.name);
    if (nameErr) errors.name = nameErr;
    setProfileErrors(errors);
    if (Object.keys(errors).length) return;

    setSavingProfile(true);
    const result = await updateProfile({
      name: profile.name.trim(),
      preferences: {
        emailNotifications: profile.emailNotifications,
        gridAlerts: profile.gridAlerts,
        energyUnit: profile.energyUnit,
      },
    });

    setSavingProfile(false);
    if (result.success) {
      toast.success('Profile saved successfully');
    } else {
      setProfileError(result.message);
      toast.error(result.message);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');

    const errors = {};
    const currentErr = validatePassword(passwordForm.currentPassword);
    const newErr = validatePasswordStrength(passwordForm.newPassword);
    if (currentErr) errors.currentPassword = currentErr;
    if (newErr) errors.newPassword = newErr;
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    setPasswordErrors(errors);
    if (Object.keys(errors).length) return;

    setSavingPassword(true);
    const result = await updatePassword({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    });

    setSavingPassword(false);

    if (result.success) {
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated. You remain signed in.');
    } else {
      setPasswordError(result.message);
      toast.error(result.message);
    }
  };

  const ErrorBanner = ({ message }) =>
    message ? (
      <p role="alert" className="notice mb-4 bg-danger-soft border-danger-line text-danger-text">{message}</p>
    ) : null;

  if (!user) return null;

  const passwordField = (id, label, extra) => (
    <FormField
      label={label}
      id={id}
      type="password"
      value={passwordForm[id]}
      onChange={(e) => {
        const { value } = e.target;
        setPasswordForm((p) => ({ ...p, [id]: value }));
      }}
      error={passwordErrors[id]}
      required
      maxLength={128}
      {...extra}
    />
  );

  const preference = (key, label) => (
    <label className="flex items-center gap-3 cursor-pointer text-sm text-secondary">
      <input
        type="checkbox"
        checked={profile[key]}
        onChange={(e) => {
          const { checked } = e.target;
          setProfile((p) => ({ ...p, [key]: checked }));
        }}
        className="check"
      />
      {label}
    </label>
  );

  return (
    <div className="max-w-2xl space-y-4 pb-8">
      <SectionTitle title="Settings" subtitle="Your profile, wallet, grid preferences and password." />

      <section className="panel panel-pad">
        <h2 className="panel-title mb-3">Profile</h2>
        <ErrorBanner message={profileError} />
        <form onSubmit={handleProfileSubmit} className="space-y-3" noValidate>
          <FormField
            label="Email"
            id="email"
            value={user.email}
            disabled
            onChange={() => {}}
            hint={user.isEmailVerified ? 'Email verified' : 'Email not verified. Check your inbox or use the banner to resend.'}
          />
          <FormField
            label="Display name"
            id="name"
            value={profile.name}
            onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
            error={profileErrors.name}
            required
          />
          <Button type="submit" variant="primary" loading={savingProfile}>Save profile</Button>
        </form>
      </section>

      <WalletLinkCard />

      <section className="panel panel-pad">
        <h2 className="panel-title mb-3">Grid preferences</h2>
        <form onSubmit={handleProfileSubmit} className="space-y-3">
          {preference('emailNotifications', 'Email notifications for grid alerts')}
          {preference('gridAlerts', 'Real-time grid anomaly alerts')}
          <div>
            <label htmlFor="energyUnit" className="field-label">Energy display unit</label>
            <select
              id="energyUnit"
              value={profile.energyUnit}
              onChange={(e) => setProfile((p) => ({ ...p, energyUnit: e.target.value }))}
              className="input"
            >
              <option value="kWh">kWh</option>
              <option value="MWh">MWh</option>
            </select>
          </div>
          <Button type="submit" loading={savingProfile}>Save preferences</Button>
        </form>
      </section>

      {profile.gridAlerts && (
        <section className="panel">
          <h2 className="panel-title px-4 py-3 border-b border-line">Grid anomaly alerts</h2>
          {anomaliesLoading && <SkeletonRows rows={3} label="Scanning your meters for anomalies" />}
          {anomaliesError && <p role="alert" className="px-4 py-3 text-sm text-danger-text">{anomaliesError}</p>}
          {!anomaliesLoading && !anomaliesError && anomalies.length === 0 && (
            <Empty title="No anomalies in the last 14 days" description="Your meters look healthy." />
          )}
          {anomalies.length > 0 && (
            <ul className="divide-y divide-line">
              {anomalies.map((a, i) => {
                const score = typeof a.anomaly_score === 'number' ? Math.round(a.anomaly_score * 100) : null;
                const codes = Array.isArray(a.reason_codes) ? a.reason_codes : [];
                return (
                  <li key={i} className="flex items-start justify-between gap-3 px-4 py-2">
                    <div className="min-w-0">
                      <p className="text-sm text-fg capitalize">{codes[0]?.replace(/_/g, ' ') || 'meter anomaly'}</p>
                      <p className="text-xs text-muted">{a.timestamp ? new Date(a.timestamp).toLocaleString() : ''}</p>
                    </div>
                    {score !== null && <span className="badge badge-warning">Score {score}%</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section className="panel panel-pad">
        <h2 className="panel-title mb-3">Security</h2>
        <ErrorBanner message={passwordError} />
        <form onSubmit={handlePasswordSubmit} className="space-y-3" noValidate>
          {passwordField('currentPassword', 'Current password', { autoComplete: 'current-password' })}
          {passwordField('newPassword', 'New password', { autoComplete: 'new-password', hint: 'Min 8 characters, uppercase letter and number' })}
          {passwordField('confirmPassword', 'Confirm new password', { autoComplete: 'new-password' })}
          <Button type="submit" loading={savingPassword}>Update password</Button>
        </form>
      </section>

      <section className="panel panel-pad flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted break-all">Signed in as <span className="text-fg">{user.email}</span></p>
        <Button onClick={logout}>Sign out of all devices</Button>
      </section>
    </div>
  );
};

export default Settings;
