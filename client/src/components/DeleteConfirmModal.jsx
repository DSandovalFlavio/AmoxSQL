import { useState, useEffect } from 'react';
import { useEscape } from '../hooks/useEscape';

import { Fallo } from './base/Estados';
import Dialogo from './base/Dialogo';
const DeleteConfirmModal = ({ isOpen, onClose, onConfirm, itemName, itemType }) => {
    useEscape(onClose, isOpen);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (isOpen) {
            setError(null);
            setLoading(false);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleDelete = async () => {
        setLoading(true);
        setError(null);
        try {
            await onConfirm();
            onClose();
        } catch (err) {
            setError(err.message || "An error occurred during deletion.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialogo ancho="400px">
                <h3 style={{ marginTop: 0, color: 'var(--text-active)', fontSize: '14px' }}>
                    Delete {itemType}
                </h3>

                <div style={{ marginBottom: '20px', fontSize: '13px', color: 'var(--text-color)', lineHeight: '1.5' }}>
                    Are you sure you want to delete this {itemType.toLowerCase()}?<br /><br />
                    <strong style={{ color: 'var(--text-active)', wordBreak: 'break-all' }}>{itemName}</strong>
                    {itemType === 'Table' && <div style={{ marginTop: '8px', color: 'var(--color-destructive)', fontWeight: 'bold' }}>This action cannot be undone.</div>}
                </div>

                {error && <Fallo titulo="Couldn't delete" detalle={error} />}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button type="button" onClick={onClose} disabled={loading} style={{
                        backgroundColor: 'var(--surface-overlay)', padding: '6px 16px', borderRadius: '4px',
                        border: '1px solid var(--border-color)', color: 'var(--text-color)', cursor: loading ? 'default' : 'pointer', fontWeight: '500', opacity: loading ? 0.7 : 1
                    }}>
                        Cancel
                    </button>
                    <button type="button" onClick={handleDelete} disabled={loading} style={{
                        backgroundColor: 'var(--color-destructive)', padding: '6px 16px', borderRadius: '4px',
                        border: 'none', color: 'var(--color-destructive-text)', fontWeight: 'bold', cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.7 : 1
                    }}>
                        {loading ? 'Deleting…' : 'Delete'}
                    </button>
                </div>
            </Dialogo>
    );
};

export default DeleteConfirmModal;
