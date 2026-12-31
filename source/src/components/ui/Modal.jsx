import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useOriginModalMotion } from '../motion/useOriginModalMotion.js';

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
  full: 'max-w-[96vw]',
};

export function Modal({
  open = false,
  onClose,
  title,
  ariaLabel,
  subtitle,
  footer = null,
  size = 'md',
  closeOnOverlay = true,
  hideHeader = false,
  originRect = null,
  triggerRef = null,
  className = '',
  bodyClassName = '',
  children,
  ...rest
}) {
  const cardRef = useRef(null);
  const { shouldRender, isClosing } = useOriginModalMotion(open, cardRef, {
    originRect,
    triggerRef,
  });

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && typeof onClose === 'function') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!shouldRender) return null;

  const dialogLabel = ariaLabel || (typeof title === 'string' ? title : undefined);

  const dialogNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dialogLabel}
      className={`af-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-5 select-none ${
        isClosing ? 'pointer-events-none' : ''
      }`}
      onMouseDown={(e) => {
        if (!isClosing && closeOnOverlay && e.target === e.currentTarget && typeof onClose === 'function') {
          onClose();
        }
      }}
      {...rest}
    >
      <span
        aria-hidden="true"
        className="af-modal-scrim block absolute inset-0 z-0"
        style={{
          backgroundColor: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.55))',
          backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
          WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
        }}
        onMouseDown={() => {
          if (!isClosing && closeOnOverlay && typeof onClose === 'function') {
            onClose();
          }
        }}
      />
      <div
        ref={cardRef}
        className={`af-modal-card relative z-10 af-lg-panel af-squircle w-full flex flex-col overflow-hidden bg-[var(--surface-glass-modal,var(--surface-glass-card))] text-[var(--text-primary)] shadow-2xl ${
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        } ${className}`}
        style={{
          borderRadius: 'var(--radius-modal, 28px)',
          '--squircle-radius': 'var(--radius-modal, 28px)',
          backdropFilter: 'var(--glass-backdrop, none)',
          WebkitBackdropFilter: 'var(--glass-backdrop, none)',
        }}
      >
        {!hideHeader && (title || onClose) && (
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[var(--border-hairline)] shrink-0">
            <div className="min-w-0">
              {title && (
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">{subtitle}</p>
              )}
            </div>
            {typeof onClose === 'function' && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="af-press w-8 h-8 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
                style={{ borderRadius: 'var(--radius-btn, 12px)' }}
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
        )}

        <div className={`flex-1 min-h-0 overflow-y-auto p-6 ${bodyClassName}`}>{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[var(--border-hairline)] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body && typeof createPortal === 'function') {
    return createPortal(dialogNode, document.body);
  }
  return dialogNode;
}

export default Modal;
