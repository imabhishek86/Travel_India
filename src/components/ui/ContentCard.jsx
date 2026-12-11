import React from 'react';
import { CARD_CLASS, CARD_INTERACTIVE_CLASS } from '../../styles/designTokens';

const ContentCard = ({
  interactive = false,
  className = '',
  children,
  ...props
}) => {
  const baseClass = interactive ? CARD_INTERACTIVE_CLASS : CARD_CLASS;
  return (
    <div className={`${baseClass} ${className}`} {...props}>
      {children}
    </div>
  );
};

export default ContentCard;
