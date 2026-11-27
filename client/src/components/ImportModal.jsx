import { useState, useEffect } from 'react';
import { useEscape } from '../hooks/useEscape';

const ImportModal = ({ isOpen, onClose, onImport, initialFile = '', isFolder = false }) => {
    useEscape(onClose, isOpen);
    const [tableName, setTableName] = useState('');
    const [targetSchema, setTargetSchema] = useState('');
    const [cleanColumns, setCleanColumns] = useState(true);
    // 6.0 (O5): a JSON whose records don't share a shape, kept as one VARIANT column.
    const [comoVariant, setComoVariant] = useState(false);
    const [fileType, setFileType] = useState('csv'); // csv | parquet | json
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [successSummary, setSuccessSummary] = useState(null);

    useEffect(() => {
        if (isOpen) {
            // Reset state
            setSuccessSummary(null);
            setError(null);
            setLoading(false);
            setTargetSchema('');
            setComoVariant(false);

            if (initialFile) {
                // Suggest table name from folder/filename
                const name = initialFile.split(/[/\\]/).pop().split('.')[0];
                setTableName(name.replace(/[^a-zA-Z0-9]/g, '_'));
            }
        }
    }, [isOpen, initialFile]);

    if (!isOpen) return null;
    const esJson = isFolder ? fileType === 'json' : /\.(json|jsonl|ndjson)$/i.test(initialFile || '');

    const handleSubmit = async (e) => {
        e.preventDefault();

        let finalPath = initialFile;
        if (isFolder) {
            // Append glob pattern based on file type
            finalPath = `${initialFile.replace(/\\/g, '/')}`;
            if (!finalPath.endsWith('/')) finalPath += '/';
            finalPath += `*.${fileType}`;
        }

        setLoading(true);
        setError(null);

        try {
            const result = await onImport(tableName, cleanColumns, isFolder ? finalPath : null, targetSchema.trim() || null, { comoVariant: esJson && comoVariant });

            if (result && result.success) {
                setSuccessSummary(result.summary || "Import completed successfully.");
            } else {
                setError(result?.error || "Import failed.");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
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
                    {successSummary ? 'Import Completed' : (isFolder ? 'Import Folder to Database' : 'Import File to Database')}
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
                    /* Import Form */
                    <>
                        <div style={{ marginBottom: '16px', fontSize: '12px', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                            {isFolder ? 'Folder:' : 'File:'} {initialFile}
                        </div>

                        {loading && <div style={{ padding: '12px', textAlign: 'center', color: 'var(--accent-color-user)' }}>Importing...</div>}
                        {error && <div style={{ padding: '12px', backgroundColor: 'var(--feedback-error-bg)', color: 'var(--feedback-error-text)', borderRadius: '4px', marginBottom: '8px', fontSize: '12px', border: '1px solid var(--feedback-error-border)' }}>{error}</div>}

                        {!loading && (
                            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                <div>
                                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Table Name</label>
                                    <input
                                        type="text"
                                        value={tableName}
                                        onChange={(e) => setTableName(e.target.value)}
                                        style={{ width: '100%', boxSizing: 'border-box', padding: '8px', backgroundColor: 'var(--input-bg)', border: '1px solid var(--border-color)', color: 'var(--text-active)', borderRadius: '4px' }}
                                        autoFocus
                                        required
                                    />
                                </div>

                                <div>
                                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>
                                        Schema <span style={{ color: 'var(--text-muted)' }}>(optional — created if it doesn't exist)</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={targetSchema}
                                        onChange={(e) => setTargetSchema(e.target.value)}
                                        placeholder="main"
                                        style={{ width: '100%', boxSizing: 'border-box', padding: '8px', backgroundColor: 'var(--input-bg)', border: '1px solid var(--border-color)', color: 'var(--text-active)', borderRadius: '4px' }}
                                    />
                                </div>

                                {isFolder && (
                                    <div style={{ backgroundColor: 'var(--panel-bg)', padding: '12px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold' }}>File Type to Import</label>
                                        <div style={{ display: 'flex', gap: '16px' }}>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', cursor: 'pointer' }}>
                                                <input
                                                    type="radio"
                                                    name="fileType"
                                                    checked={fileType === 'csv'}
                                                    onChange={() => setFileType('csv')}
                                                /> CSV (*.csv)
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', cursor: 'pointer' }}>
                                                <input
                                                    type="radio"
                                                    name="fileType"
                                                    checked={fileType === 'parquet'}
                                                    onChange={() => setFileType('parquet')}
                                                /> Parquet (*.parquet)
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', cursor: 'pointer' }}>
                                                <input
                                                    type="radio"
                                                    name="fileType"
                                                    checked={fileType === 'json'}
                                                    onChange={() => setFileType('json')}
                                                /> JSON (*.json)
                                            </label>
                                        </div>
                                    </div>
                                )}

                                {esJson && (
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                                        <input type="checkbox" id="comoVariant" checked={comoVariant} onChange={(e) => setComoVariant(e.target.checked)} style={{ marginTop: '2px' }} />
                                        <label htmlFor="comoVariant" style={{ fontSize: '12px', cursor: 'pointer', lineHeight: 1.4 }}>
                                            Keep each record as it is (one VARIANT column)
                                            <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-tertiary)' }}>
                                                For records that don't share the same fields. Read them with <code>datos.field</code>; the profile says which keys appear and how often.
                                            </span>
                                        </label>
                                    </div>
                                )}

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', ...(esJson && comoVariant ? { opacity: 0.5, pointerEvents: 'none' } : {}) }}>
                                    <input
                                        type="checkbox"
                                        id="cleanCols"
                                        checked={cleanColumns}
                                        onChange={(e) => setCleanColumns(e.target.checked)}
                                    />
                                    <label htmlFor="cleanCols" style={{ fontSize: '12px', cursor: 'pointer' }}>
                                        Clean Column Names (spaces -&gt; underscores)
                                    </label>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                                    <button type="button" onClick={handleClose} style={{ backgroundColor: 'var(--surface-overlay)', padding: '6px 12px', borderRadius: '4px', border: '1px solid var(--border-color)', color: 'var(--text-color)', cursor: 'pointer' }}>Cancel</button>
                                    <button type="submit" style={{ backgroundColor: 'var(--accent-color-user)', padding: '6px 12px', borderRadius: '4px', border: 'none', color: 'var(--button-text-color)', fontWeight: 'bold', cursor: 'pointer' }}>Import</button>
                                </div>
                            </form>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default ImportModal;
