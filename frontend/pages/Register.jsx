import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import FormField from '../components/ui/FormField';
import AuthPage from '../components/kit/AuthPage';
import Button from '../components/kit/Button';
import CaptchaField from '../components/ui/CaptchaField';
import { validateRegisterForm, hasErrors } from '../utils/validation';
import { useToast } from '../context/ToastContext';
import { authApi } from '../utils/api';
import {
  executeRecaptchaV3,
  getCaptchaProvider,
  getCaptchaSiteKey,
  getRecaptchaVersion,
  isCaptchaConfiguredLocally,
} from '../utils/captcha';
import logo from '../../ecopulse/src/assets/logo.png';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const captchaRef = useRef(null);
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const localCaptchaProvider = getCaptchaProvider();
  const localCaptchaSiteKey = getCaptchaSiteKey(localCaptchaProvider);
  const isRecaptchaV3 = localCaptchaProvider === 'recaptcha' && getRecaptchaVersion() === 'v3';

  useEffect(() => {
    let cancelled = false;

    const loadCaptchaConfig = async () => {
      try {
        const data = await authApi.getCaptchaConfig();
        if (!cancelled) {
          setCaptchaRequired(Boolean(data?.captcha?.required));
        }
      } catch {
        if (!cancelled) {
          setCaptchaRequired(false);
        }
      }
    };

    loadCaptchaConfig();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const resetCaptcha = () => {
    setCaptchaToken('');
    setCaptchaError('');
    captchaRef.current?.reset?.();
    setCaptchaResetKey((key) => key + 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setCaptchaError('');

    const errors = validateRegisterForm(formData);
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    if (captchaRequired && !isCaptchaConfiguredLocally()) {
      const message =
        'Registration CAPTCHA is enabled on the server but the frontend site key is missing. Set VITE_CAPTCHA_PROVIDER and the matching VITE_*_SITE_KEY in Vercel.';
      setFormError(message);
      toast.error(message);
      return;
    }

    let token = captchaToken;

    if (captchaRequired && isRecaptchaV3) {
      try {
        token = await executeRecaptchaV3(localCaptchaSiteKey);
      } catch {
        const message = 'CAPTCHA verification failed. Please try again.';
        setCaptchaError(message);
        toast.error(message);
        return;
      }
    }

    if (captchaRequired && !token) {
      const message = 'Please complete the CAPTCHA verification.';
      setCaptchaError(message);
      toast.error(message);
      return;
    }

    setIsSubmitting(true);

    const { confirmPassword, ...registerData } = formData;
    const payload = {
      ...registerData,
      name: registerData.name.trim(),
      email: registerData.email.trim(),
      ...(token ? { captchaToken: token } : {}),
    };

    const result = await register(payload);

    if (result.success) {
      if (result.requiresLogin) {
        toast.info(result.message || 'Registration complete. Please sign in.');
        navigate('/login', { replace: true });
      } else {
        toast.success('Account created successfully!');
        navigate('/', { replace: true });
      }
    } else {
      setFormError(result.message);
      toast.error(result.message);
      if (Array.isArray(result.errors)) {
        const serverErrors = {};
        result.errors.forEach((msg) => {
          if (msg.toLowerCase().includes('email')) serverErrors.email = msg;
          else if (msg.toLowerCase().includes('password')) serverErrors.password = msg;
          else if (msg.toLowerCase().includes('name')) serverErrors.name = msg;
        });
        setFieldErrors((prev) => ({ ...prev, ...serverErrors }));
      }
      if (
        result.code === 'CAPTCHA_REQUIRED'
        || result.code === 'CAPTCHA_FAILED'
        || result.code === 'CAPTCHA_ERROR'
        || /captcha/i.test(result.message || '')
      ) {
        resetCaptcha();
      }
      setIsSubmitting(false);
    }
  };

  const field = (id, label, extra) => (
    <FormField
      label={label}
      id={id}
      value={formData[id]}
      onChange={handleChange}
      error={fieldErrors[id]}
      required
      {...extra}
    />
  );

  return (
    <AuthPage
      logo={logo}
      title="Create your account"
      subtitle={<>Already have an account? <Link to="/login" className="link">Sign in</Link></>}
      error={formError}
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {field('name', 'Full name', { autoComplete: 'name' })}
        {field('email', 'Email address', { type: 'email', autoComplete: 'email' })}
        {field('password', 'Password', {
          type: 'password',
          autoComplete: 'new-password',
          maxLength: 128,
          hint: '8–128 characters, with an uppercase letter and number',
        })}
        {field('confirmPassword', 'Confirm password', { type: 'password', autoComplete: 'new-password', maxLength: 128 })}

        {captchaRequired && isCaptchaConfiguredLocally() && (
          <div className="space-y-2">
            <CaptchaField
              ref={captchaRef}
              resetKey={captchaResetKey}
              disabled={isSubmitting}
              onTokenChange={setCaptchaToken}
              onError={setCaptchaError}
            />
            {captchaError && <p role="alert" className="field-error">{captchaError}</p>}
          </div>
        )}

        <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
          Create account
        </Button>
      </form>
    </AuthPage>
  );
};

export default Register;
