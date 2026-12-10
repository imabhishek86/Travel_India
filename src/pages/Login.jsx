import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthSplitLayout from '../components/ui/AuthSplitLayout';
import PasswordInput from '../components/ui/PasswordInput';
import { useAuth } from '../hooks/useAuth';
import {
  AUTH_BTN_CLASS,
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
  LABEL_CLASS,
} from '../styles/designTokens';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Login = () => {
  const { isAuthenticated, isLoading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo = location.state?.from?.pathname || '/profile';

  if (!isLoading && isAuthenticated && !successMessage) {
    return <Navigate to={redirectTo} replace />;
  }

  const validateForm = () => {
    const errors = {};
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    setSuccessMessage('');

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
      });
      setSuccessMessage('Signed in! Opening your account...');
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(error?.message || 'Unable to log in right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      heroHeading="Every Journey Has a Story."
      heroDescription="Your personal space to preserve travel memories, explore destinations and relive every adventure."
      formEyebrow="Traveler Sign In"
      formTitle="Welcome Back"
      formDescription="Sign in to continue your travel journey."
      topSwitchPrompt="Don't have an account?"
      topSwitchLabel="Create Account"
      topSwitchTo="/register"
    >
      {serverError && (
        <div
          role="alert"
          className="mb-4 bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm"
        >
          {serverError}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-sm"
        >
          {successMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className={LABEL_CLASS}>
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: '' }));
              }
            }}
            placeholder="traveler@example.com"
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            className={fieldErrors.email ? INPUT_ERROR_CLASS : INPUT_CLASS}
          />
          {fieldErrors.email && (
            <p id="login-email-error" className="mt-1 text-xs font-medium text-red-700">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <PasswordInput
          id="login-password"
          label="Password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: '' }));
            }
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          disabled={isSubmitting}
          error={fieldErrors.password}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className={`${AUTH_BTN_CLASS} mt-1`}
        >
          {isSubmitting ? 'Signing in...' : 'Sign In →'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-[#E9E3D9] text-center text-sm text-stone-600">
        Don&apos;t have an account?{' '}
        <Link
          to="/register"
          className="font-semibold text-[#D93608] hover:text-[#B52800] rounded px-1 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
        >
          Create Account
        </Link>
      </div>
    </AuthSplitLayout>
  );
};

export default Login;
