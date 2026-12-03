import { useEffect, useRef } from 'react'
import './ConfirmDialog.css'

function ConfirmDialog({
  isOpen,
  title,
  message,
  detail,
  confirmLabel = 'Remove',
  cancelLabel = 'Cancel',
  isConfirming = false,
  onConfirm,
  onCancel,
}) {
  const cancelButtonRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return

    cancelButtonRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isConfirming) {
        onCancel?.()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isConfirming, onCancel])

  if (!isOpen) return null

  return (
    <div
      className="confirm-dialog__backdrop"
      role="presentation"
      onClick={() => {
        if (!isConfirming) onCancel?.()
      }}
    >
      <div
        className="confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="confirm-dialog-title" className="confirm-dialog__title">
          {title}
        </h3>

        <p id="confirm-dialog-description" className="confirm-dialog__message">
          {message}
        </p>

        {detail && <p className="confirm-dialog__detail">{detail}</p>}

        <div className="confirm-dialog__actions">
          <button
            ref={cancelButtonRef}
            type="button"
            className="confirm-dialog__btn confirm-dialog__btn--cancel"
            onClick={onCancel}
            disabled={isConfirming}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="confirm-dialog__btn confirm-dialog__btn--danger"
            onClick={onConfirm}
            disabled={isConfirming}
          >
            {isConfirming ? 'Removing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ConfirmDialog