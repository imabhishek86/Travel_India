import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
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
const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password1',
  'password12',
  'password123',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty123',
  'admin123',
  'welcome123',
  'letmein123',
  'iloveyou1',
  'abcdef12',
  'abcd1234',
]);

const validatePasswordStrength = (password) => {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must not exceed 128 characters.';
  }
  if (!password.trim()) {
    return 'Password cannot consist only of whitespace.';
  }
  if (/^(.)\1+$/.test(password)) {
    return 'Password cannot consist of a single repeated character.';
  }
  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) {
    return 'Please choose a stronger, less predictable password.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return '';
};

const Register = () => {
  const { isAuthenticated, isLoading, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && isAuthenticated && !successMessage) {
    return <Navigate to="/profile" replace />;
  }

  const validateForm = () => {
    const errors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      errors.name = 'Name must be at least 2 characters long.';
    } else if (trimmedName.length > 100) {
      errors.name = 'Name must not exceed 100 characters.';
    }

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      errors.password = passwordError;
    }

    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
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
      await register({
        fullName: name.trim(),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      });
      setSuccessMessage('Account created! Redirecting to your profile...');
      navigate('/profile', { replace: true });
    } catch (error) {
      if (Array.isArray(error?.details) && error.details.length > 0) {
        setServerError(error.details.join(' '));
      } else {
        setServerError(
          error?.message || 'Unable to create your account right now. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      heroHeading="Every Journey Has a Story."
      heroDescription="Your personal space to preserve travel memories, explore destinations and relive every adventure."
      formEyebrow="Join TravelMap India"
      formTitle="Create Your Account"
      formDescription="Start building your personal travel journal."
      topSwitchPrompt="Already have an account?"
      topSwitchLabel="Sign In"
      topSwitchTo="/login"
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
          <label htmlFor="register-name" className={LABEL_CLASS}>
            Full Name
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (fieldErrors.name) {
                setFieldErrors((prev) => ({ ...prev, name: '' }));
              }
            }}
            placeholder="Aarav Sharma"
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? 'register-name-error' : undefined}
            className={fieldErrors.name ? INPUT_ERROR_CLASS : INPUT_CLASS}
          />
          {fieldErrors.name && (
            <p id="register-name-error" className="mt-1 text-xs font-medium text-red-700">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="register-email" className={LABEL_CLASS}>
            Email Address
          </label>
          <input
            id="register-email"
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
            aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
            className={fieldErrors.email ? INPUT_ERROR_CLASS : INPUT_CLASS}
          />
          {fieldErrors.email && (
            <p id="register-email-error" className="mt-1 text-xs font-medium text-red-700">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <PasswordInput
          id="register-password"
          label="Password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: '' }));
            }
          }}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          disabled={isSubmitting}
          error={fieldErrors.password}
          hint="Use 8 or more characters for stronger account protection."
        />

        <PasswordInput
          id="register-confirm-password"
          label="Confirm Password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (fieldErrors.confirmPassword) {
              setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
            }
          }}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          disabled={isSubmitting}
          error={fieldErrors.confirmPassword}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className={`${AUTH_BTN_CLASS} mt-1`}
        >
          {isSubmitting ? 'Creating account...' : 'Create Account →'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-[#E9E3D9] text-center text-sm text-stone-600">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-[#D93608] hover:text-[#B52800] rounded px-1 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
        >
          Sign In
        </Link>
      </div>
    </AuthSplitLayout>
  );
};

export default Register;
