import { API_BASE } from '../api.js';
import { useState, useEffect } from 'react';
import { useEscape } from '../hooks/useEscape';

const SaveQueryModal = ({ isOpen, onClose, onSave, initialName = '', initialFolder = '', title = 'Save Query', placeholder = 'query.sql or notebook.sqlnb', hideDescription = false }) => {
    useEscape(onClose, isOpen);
    const [filename, setFilename] = useState(initialName);
    const [description, setDescription] = useState('');
    const [folders, setFolders] = useState([]);
    const [selectedFolder, setSelectedFolder] = useState('');
    const [loadingFolders, setLoadingFolders] = useState(false);

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [successSummary, setSuccessSummary] = useState(null);

    useEffect(() => {
        if (isOpen) {
            setFilename(initialName); // Reset name on open
            setSelectedFolder(initialFolder);
            setSuccessSummary(null);
            setError(null);
            setSaving(false);
            fetchFolders();
        }
    }, [isOpen]);

    const fetchFolders = async () => {
        setLoadingFolders(true);
        try {
            const response = await fetch(`${API_BASE}/api/folders`);
            if (response.ok) {
                const data = await response.json();
                setFolders(data);
            }
        } catch (err) {
            console.error("Failed to load folders", err);
        } finally {
            setLoadingFolders(false);
        }
    };

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();

        let fullPath = filename;
        if (selectedFolder) {
            fullPath = `${selectedFolder}/${filename}`;
        }

        setSaving(true);
        setError(null);

        try {
            // onSave (triggered from App.jsx handleSaveAs) returns a result object now
            const result = await onSave(fullPath, description);

            if (result && result.success) {
                setSuccessSummary(result.summary || "File saved successfully.");
            } else {
                setError(result?.error || "Save failed.");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleClose = () => {
        setSuccessSummary(null);
        onClose();
    };

    return (
        <div className="modal-overlay" style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'var(--overlay-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 'var(--z-dialogo)',

        }}>
            <div className="modal-panel" style={{
                backgroundColor: 'var(--surface-overlay)', padding: '24px', borderRadius: '12px', width: '400px',
                border: '1px solid var(--border-default)', boxShadow: 'var(--shadow-lg)',
                color: 'var(--text-secondary)', fontFamily: 'inherit'
            }}>
                <h3 style={{ marginTop: 0, color: 'var(--text-active)', fontSize: '14px' }}>
                    {successSummary ? 'Save Completed' : title}
                </h3>

                {successSummary ? (
                    /* Success View */
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div style={{ padding: '16px', backgroundColor: 'var(--feedback-success-bg)', border: '1px solid var(--feedback-success-border)', borderRadius: '4px', color: 'var(--feedback-success-text)', whiteSpace: 'pre-wrap', fontSize: '13px' }}>
                            <strong>Success!</strong><br /><br />
                            {successSummary}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button onClick={handleClose} style={{ backgroundColor: 'var(--accent-color-user)', padding: '8px 16px', borderRadius: '4px', border: 'none', color: 'var(--button-text-color)', fontWeight: 'bold', cursor: 'pointer' }}>
                                Close
                            </button>
                        </div>
                    </div>
                ) : (
                    /* Save Form */
                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {saving && <div style={{ padding: '12px', textAlign: 'center', color: 'var(--accent-color-user)' }}>Saving...</div>}
                        {error && <div style={{ padding: '12px', backgroundColor: 'var(--feedback-error-bg)', color: 'var(--feedback-error-text)', borderRadius: '4px', marginBottom: '8px', fontSize: '12px', border: '1px solid var(--feedback-error-border)' }}>{error}</div>}

                        {!saving && (
                            <>
                                <div>
                                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Folder</label>
                                    <select
                                        value={selectedFolder}
                                        onChange={(e) => setSelectedFolder(e.target.value)}
                                        style={{ width: '100%', padding: '8px', backgroundColor: 'var(--input-bg)', border: '1px solid var(--border-color)', color: 'var(--text-active)', borderRadius: '4px' }}
                                    >
                                        {folders.map(f => (
                                            <option key={f.path} value={f.path}>
                                                {f.name === 'Root' ? '/ (Root)' : f.path}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Filename</label>
                                    <input
                                        type="text"
                                        value={filename}
                                        onChange={(e) => setFilename(e.target.value)}
                                        placeholder={placeholder}
                                        style={{ width: '100%', boxSizing: 'border-box', padding: '8px', backgroundColor: 'var(--input-bg)', border: '1px solid var(--border-color)', color: 'var(--text-active)', borderRadius: '4px' }}
                                        autoFocus
                                        required
                                    />
                                </div>
                                {!hideDescription && (
                                    <div>
                                        <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Description (optional)</label>
                                        <textarea
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                            placeholder="What does this query do?"
                                            style={{ width: '100%', boxSizing: 'border-box', padding: '8px', height: '80px', backgroundColor: 'var(--input-bg)', border: '1px solid var(--border-color)', color: 'var(--text-active)', resize: 'vertical', borderRadius: '4px' }}
                                        />
                                    </div>
                                )}
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                                    <button type="button" onClick={handleClose} style={{ backgroundColor: 'var(--surface-overlay)', padding: '6px 12px', borderRadius: '4px', border: '1px solid var(--border-color)', color: 'var(--text-color)', cursor: 'pointer' }}>Cancel</button>
                                    <button type="submit" style={{ backgroundColor: 'var(--accent-color-user)', padding: '6px 12px', borderRadius: '4px', border: 'none', color: 'var(--button-text-color)', fontWeight: 'bold', cursor: 'pointer' }}>Save</button>
                                </div>
                            </>
                        )}
                    </form>
                )}
            </div>
        </div>
    );
};

export default SaveQueryModal;
