import React from 'react';
import { Link } from 'react-router-dom';
import { BTN_PRIMARY_CLASS, BTN_SECONDARY_CLASS } from '../../styles/designTokens';

export const PrimaryButton = ({
  to,
  children,
  className = '',
  type = 'button',
  ...props
}) => {
  if (to) {
    return (
      <Link to={to} className={`${BTN_PRIMARY_CLASS} ${className}`} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={`${BTN_PRIMARY_CLASS} ${className}`} {...props}>
      {children}
    </button>
  );
};

export const SecondaryButton = ({
  to,
  children,
  className = '',
  type = 'button',
  ...props
}) => {
  if (to) {
    return (
      <Link to={to} className={`${BTN_SECONDARY_CLASS} ${className}`} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={`${BTN_SECONDARY_CLASS} ${className}`} {...props}>
      {children}
    </button>
  );
};
