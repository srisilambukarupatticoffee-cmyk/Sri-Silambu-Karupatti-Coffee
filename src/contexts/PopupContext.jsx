import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { LuCircleCheck, LuInfo, LuTrash2, LuTriangleAlert, LuX } from 'react-icons/lu';
import '../components/PopupDialog.css';

const PopupContext = createContext(null);

const VARIANT_ICONS = {
  info: LuInfo,
  success: LuCircleCheck,
  warning: LuTriangleAlert,
  danger: LuTrash2,
};

export function PopupProvider({ children }) {
  const [popup, setPopup] = useState(null);
  const dialogRef = useRef(null);
  const resolverRef = useRef(null);
  const titleId = useId();

  const closeWith = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setPopup(null);
    if (resolve) resolve(result);
  }, []);

  const openPopup = useCallback((config) => {
    return new Promise((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setPopup(config);
    });
  }, []);

  const showAlert = useCallback((options) => {
    const normalized = typeof options === 'string' ? { message: options } : options;
    return openPopup({
      mode: 'alert',
      variant: 'info',
      title: 'Notice',
      confirmText: 'OK',
      ...normalized,
    });
  }, [openPopup]);

  const showConfirm = useCallback((options) => {
    const normalized = typeof options === 'string' ? { message: options } : options;
    return openPopup({
      mode: 'confirm',
      variant: 'warning',
      title: 'Confirm Action',
      confirmText: 'Confirm',
      cancelText: 'Cancel',
      ...normalized,
    });
  }, [openPopup]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (popup && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!popup && dialog.open) {
      dialog.close();
    }
  }, [popup]);

  // Fallback light-dismiss for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e) => {
      pressedOutside = dialog.open && isOutside(e);
    };
    const onPointerUp = (e) => {
      if (dialog.open && pressedOutside && isOutside(e)) {
        dialog.close('cancel');
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    const returnValue = dialog?.returnValue || '';
    if (dialog) dialog.returnValue = '';
    if (!popup) return;
    if (popup.mode === 'confirm') {
      closeWith(returnValue === 'confirm');
    } else {
      closeWith(undefined);
    }
  };

  const variant = popup?.variant || 'info';
  const Icon = VARIANT_ICONS[variant] || LuInfo;

  return (
    <PopupContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby={titleId}
        className="popup-card-dialog"
        onClose={handleDialogClose}
      >
        {popup && (
          <form method="dialog" className="popup-card">
            <div className="popup-card-header">
              <div className={`popup-card-icon popup-card-icon--${variant}`}>
                <Icon />
              </div>
              <div className="popup-card-heading">
                <h1 id={titleId} className="popup-card-title">
                  {popup.title}
                </h1>
                {popup.message && (
                  <p className="popup-card-message">{popup.message}</p>
                )}
              </div>
              <button
                type="submit"
                value="cancel"
                className="popup-card-close"
                aria-label="Close"
              >
                <LuX size={18} />
              </button>
            </div>

            <div className="popup-card-actions">
              {popup.mode === 'confirm' ? (
                <>
                  <button
                    type="submit"
                    value="cancel"
                    className="btn btn-ghost"
                    autoFocus
                  >
                    {popup.cancelText || 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    value="confirm"
                    className={`btn ${variant === 'danger' ? 'btn-danger' : 'btn-primary'}`}
                  >
                    {popup.confirmText || 'Confirm'}
                  </button>
                </>
              ) : (
                <button
                  type="submit"
                  value="confirm"
                  className={`btn ${variant === 'danger' ? 'btn-danger' : 'btn-primary'}`}
                  autoFocus
                >
                  {popup.confirmText || 'OK'}
                </button>
              )}
            </div>
          </form>
        )}
      </dialog>
    </PopupContext.Provider>
  );
}

export const usePopup = () => {
  const ctx = useContext(PopupContext);
  if (!ctx) {
    throw new Error('usePopup must be used within a PopupProvider');
  }
  return ctx;
};
