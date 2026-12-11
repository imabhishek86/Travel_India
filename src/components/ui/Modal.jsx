import React, { useEffect, useRef } from 'react';

const Modal = ({
  isOpen = true,
  onClose,
  ariaLabelledBy,
  maxWidthClass = 'max-w-xl',
  disableEscape = false,
  children,
}) => {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    if (panelRef.current) {
      panelRef.current.focus();
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !disableEscape && onClose) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, disableEscape, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      className="fixed inset-0 z-[1400] flex items-center justify-center p-3 sm:p-4 bg-[#292521]/50 backdrop-blur-xs overflow-y-auto"
      onClick={() => {
        if (!disableEscape && onClose) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`bg-[#F8F6F1] border border-[#E9E3D9] rounded-2xl w-full ${maxWidthClass} max-h-[92vh] overflow-y-auto shadow-[0_24px_60px_-18px_rgba(41,37,33,0.35)] relative my-auto focus:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};

export default Modal;
