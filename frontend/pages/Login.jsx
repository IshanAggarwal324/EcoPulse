import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import FormField from '../components/ui/FormField';
import AuthPage from '../components/kit/AuthPage';
import Button from '../components/kit/Button';
import { validateLoginForm, hasErrors } from '../utils/validation';
import { useToast } from '../context/ToastContext';
import logo from '../../ecopulse/src/assets/logo.png';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const errors = validateLoginForm({ email, password });
    setFieldErrors(errors);

    if (hasErrors(errors)) return;

    setIsSubmitting(true);
    const result = await login(email.trim(), password);

    if (result.success) {
      toast.success('Welcome back!');
      navigate(from, { replace: true });
    } else {
      setFormError(result.message);
      toast.error(result.message);
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPage
      logo={logo}
      title="Sign in to EcoPulse"
      subtitle={<>Or <Link to="/register" className="link">create a new account</Link></>}
      error={formError}
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <FormField
          label="Email address"
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          required
          autoComplete="email"
        />
        <FormField
          label="Password"
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          required
          autoComplete="current-password"
          maxLength={128}
        />
        <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
          Sign in
        </Button>
      </form>
    </AuthPage>
  );
};

export default Login;
