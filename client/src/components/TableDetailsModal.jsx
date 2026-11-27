import { API_BASE } from '../api.js';
import { useState, useEffect } from 'react';
import { LuTable, LuX } from "react-icons/lu";
import { useEscape } from '../hooks/useEscape';

import { Cargando } from './base/Estados';
const TableDetailsModal = ({ isOpen, onClose, tableName, schema }) => {
    useEscape(onClose, isOpen);
    const [activeTab, setActiveTab] = useState('schema'); // schema, details, preview, ddl
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Pagination for Preview
    const [page, setPage] = useState(1);
    const pageSize = 100;

    useEffect(() => {
        if (isOpen && tableName) {
            fetchDetails();
        } else {
            // Reset state on close
            setData(null);
            setActiveTab('schema');
            setPage(1);
        }
    }, [isOpen, tableName, schema]);

    // Re-fetch preview when page changes if we implement server-side pagination per page
    // For now, let's fetch first 200 rows as requested (user said "preview of 200 rows with 100 per page")
    // So we can fetch 200 once, and client-side page.

    const fetchDetails = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${API_BASE}/api/db/table-details`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tableName, schema, limit: 200, offset: 0 })
            });
            const json = await res.json();
            if (json.error) throw new Error(json.error);
            setData(json);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    // Render Helpers
    const renderSchema = () => {
        if (!data) return null;
        return (
            <div style={{ padding: '0', height: '100%', overflowY: 'auto', transform: 'translateZ(0)', contain: 'layout paint' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead style={{ position: 'sticky', top: 0, background: 'var(--header-bg)', zIndex: 1, borderBottom: '1px solid var(--border-color)' }}>
                        <tr>
                            <th style={{ textAlign: 'left', padding: '12px' }}>Field name</th>
                            <th style={{ textAlign: 'left', padding: '12px' }}>Type</th>
                            <th style={{ textAlign: 'left', padding: '12px' }}>Null</th>
                            <th style={{ textAlign: 'left', padding: '12px' }}>Key</th>
                            <th style={{ textAlign: 'left', padding: '12px' }}>Default</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.schema.map((col, idx) => (
                            <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                <td style={{ padding: '12px', color: 'var(--text-active)' }}>{col.column_name}</td>
                                <td style={{ padding: '12px', color: 'var(--accent-color-user)' }}>{col.column_type}</td>
                                <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{col.null}</td>
                                <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{col.key}</td>
                                <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{col.default}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    };

    const renderDetails = () => {
        if (!data) return null;
        return (
            <div style={{ padding: '20px', color: 'var(--text-color)' }}>
                <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '20px' }}>Table metadata</h3>

                <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '16px', fontSize: '13px' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Table name</div>
                    <div>{data.tableName}</div>

                    <div style={{ color: 'var(--text-muted)' }}>Row count</div>
                    <div>{data.totalRows}</div>

                    <div style={{ color: 'var(--text-muted)' }}>Format</div>
                    <div>DuckDB table</div>

                    {/* We could add generic info time here if avail */}
                </div>
            </div>
        );
    };

    const renderPreview = () => {
        if (!data || !data.preview) return null;

        const totalPreviewRows = data.preview.length;
        const startIdx = (page - 1) * pageSize;
        const currentRows = data.preview.slice(startIdx, startIdx + pageSize);

        return (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <div style={{ flex: 1, overflow: 'auto', transform: 'translateZ(0)', contain: 'layout paint' }}>
                    <table style={{ minWidth: '100%', borderCollapse: 'collapse', fontSize: '12px', whiteSpace: 'nowrap' }}>
                        <thead style={{ position: 'sticky', top: 0, background: 'var(--header-bg)', zIndex: 1, borderBottom: '1px solid var(--border-color)' }}>
                            <tr>
                                <th style={{ padding: '8px', width: '50px', color: 'var(--text-muted)', borderRight: '1px solid var(--border-color)' }}>#</th>
                                {data.schema.map((col, idx) => (
                                    <th key={idx} style={{ padding: '8px', borderRight: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                                        {col.column_name}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {currentRows.map((row, rIdx) => (
                                <tr key={rIdx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                    <td style={{ padding: '6px', color: 'var(--text-muted)', borderRight: '1px solid var(--border-color)', textAlign: 'right' }}>
                                        {startIdx + rIdx + 1}
                                    </td>
                                    {data.schema.map((col, cIdx) => (
                                        <td key={cIdx} style={{ padding: '6px', borderRight: '1px solid var(--border-color)', color: 'var(--text-color)' }}>
                                            {row[col.column_name]?.toString()}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {/* Pagination Controls */}
                <div style={{
                    padding: '12px', borderTop: '1px solid var(--border-color)',
                    display: 'flex', justifyContent: 'flex-end', gap: '8px', alignItems: 'center',
                    background: 'var(--panel-bg)'
                }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Showing {startIdx + 1}-{Math.min(startIdx + pageSize, totalPreviewRows)} of {totalPreviewRows}
                    </span>
                    <button
                        disabled={page === 1}
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        style={{ padding: '4px 12px', cursor: page === 1 ? 'default' : 'pointer', opacity: page === 1 ? 0.5 : 1 }}
                    >Previous</button>
                    <button
                        disabled={startIdx + pageSize >= totalPreviewRows}
                        onClick={() => setPage(p => p + 1)}
                        style={{ padding: '4px 12px', cursor: (startIdx + pageSize >= totalPreviewRows) ? 'default' : 'pointer', opacity: (startIdx + pageSize >= totalPreviewRows) ? 0.5 : 1 }}
                    >Next</button>
                </div>
            </div>
        );
    };

    const renderProfile = () => {
        if (!data || !data.profile) return (
            <div style={{ padding: '20px', color: 'var(--text-tertiary)' }}>No profile data available.</div>
        );

        return (
            <div style={{ height: '100%', overflowY: 'auto', transform: 'translateZ(0)', contain: 'layout paint' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead style={{ position: 'sticky', top: 0, background: 'var(--header-bg)', zIndex: 1, borderBottom: '1px solid var(--border-color)' }}>
                        <tr>
                            <th style={{ textAlign: 'left', padding: '12px', color: 'var(--text-muted)' }}>Column</th>
                            <th style={{ textAlign: 'left', padding: '12px', color: 'var(--text-muted)' }}>Type</th>
                            <th style={{ textAlign: 'left', padding: '12px', color: 'var(--text-muted)' }}>Nulls %</th>
                            <th style={{ textAlign: 'left', padding: '12px', color: 'var(--text-muted)' }}>Unique</th>
                            <th style={{ textAlign: 'left', padding: '12px', color: 'var(--text-muted)' }}>Min</th>
                            <th style={{ textAlign: 'left', padding: '12px', color: 'var(--text-muted)' }}>Max</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.profile.map((col, idx) => {
                            // Normalize DuckDB summarize output which can be '50%' string or 50 number
                            let nullPct = typeof col.null_percentage === 'string' ? parseFloat(col.null_percentage) : col.null_percentage;
                            if (isNaN(nullPct)) nullPct = 0;

                            return (
                                <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                    <td style={{ padding: '8px 12px', color: 'var(--text-active)' }}>{col.column_name}</td>
                                    <td style={{ padding: '8px 12px', color: 'var(--accent-color-user)' }}>{col.column_type}</td>

                                    {/* Sparkline-ish Null Bar */}
                                    <td style={{ padding: '8px 12px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <div style={{ width: '60px', height: '4px', background: 'var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
                                                <div style={{ width: `${Math.min(nullPct, 100)}%`, height: '100%', background: nullPct > 0 ? 'var(--color-error)' : 'var(--border-color)' }}></div>
                                            </div>
                                            <span style={{ color: nullPct > 0 ? 'var(--color-error)' : 'var(--text-muted)' }}>{nullPct.toFixed(1)}%</span>
                                        </div>
                                    </td>

                                    <td style={{ padding: '8px 12px', color: 'var(--text-color)' }}>{col.approx_unique}</td>
                                    <td style={{ padding: '8px 12px', color: 'var(--text-muted)' }}>{col.min || '-'}</td>
                                    <td style={{ padding: '8px 12px', color: 'var(--text-muted)' }}>{col.max || '-'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    };

    const renderDDL = () => {
        if (!data) return null;
        return (
            <div style={{ padding: '20px', height: '100%', boxSizing: 'border-box' }}>
                <textarea
                    readOnly
                    value={data.ddl || '-- DDL not available'}
                    style={{
                        width: '100%', height: '100%',
                        background: 'var(--input-bg)', color: 'var(--text-color)',
                        border: '1px solid var(--border-color)', padding: '16px',
                        fontFamily: 'monospace', fontSize: '13px',
                        resize: 'none'
                    }}
                />
            </div>
        );
    }


    return (
        <div className="modal-overlay" style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'var(--overlay-bg)', zIndex: 'var(--z-dialogo)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
            <div className="modal-panel" style={{
                width: '90%', height: '90%',
                backgroundColor: 'var(--surface-overlay)',
                borderRadius: '12px',
                display: 'flex', flexDirection: 'column',
                overflow: 'hidden',
                boxShadow: 'var(--shadow-lg)',
                border: '1px solid var(--border-default)'
            }}>
                {/* Header */}
                <div className="amox-modal-header">
                    <h2 className="amox-modal-title">
                        <LuTable size={16} color="var(--accent-primary)" />
                        {tableName}
                    </h2>
                    <button className="amox-modal-close" onClick={onClose} title="Close">
                        <LuX size={18} />
                    </button>
                </div>

                {/* Tabs — segmented control */}
                <div style={{ padding: '12px 16px' }}>
                    <div className="seg" style={{ display: 'inline-flex' }}>
                        {['Schema', 'Profile', 'Details', 'Preview', 'DDL'].map(tab => {
                            const key = tab.toLowerCase();
                            return (
                                <button
                                    key={key}
                                    onClick={() => { setActiveTab(key); setPage(1); }}
                                    className={`seg-item${activeTab === key ? ' seg-item--active' : ''}`}
                                >
                                    {tab}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Content */}
                <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
                    {loading && (
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'color-mix(in srgb, var(--surface-base) 80%, transparent)', zIndex: 10 }}>
                            <Cargando texto="Loading details…" />
                        </div>
                    )}
                    {error && (
                        <div style={{ padding: '20px', color: 'var(--feedback-error-text)' }}>Error: {error}</div>
                    )}

                    {!loading && !error && (
                        <>
                            {activeTab === 'schema' && renderSchema()}
                            {activeTab === 'profile' && renderProfile()}
                            {activeTab === 'details' && renderDetails()}
                            {activeTab === 'preview' && renderPreview()}
                            {activeTab === 'ddl' && renderDDL()}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TableDetailsModal;
