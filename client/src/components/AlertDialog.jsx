import { useEffect } from 'react';

import Dialogo from './base/Dialogo';
const AlertDialog = ({ isOpen, onClose, title = 'Notification', message, type = 'info' }) => {
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (isOpen && (e.key === 'Escape' || e.key === 'Enter')) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <Dialogo encima ancho="400px">
                <h3 style={{ marginTop: 0, color: 'var(--text-active)', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {title}
                </h3>

                <div style={{ marginBottom: '20px', fontSize: '13px', color: 'var(--text-color)', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                    {message}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button className="btn-primario" type="button" onClick={onClose} autoFocus>
                        OK
                    </button>
                </div>
            </Dialogo>
    );
};

export default AlertDialog;
