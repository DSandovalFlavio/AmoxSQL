import { API_BASE } from '../api.js';
import { useState, useEffect } from 'react';
import { LuSearch, LuX } from "react-icons/lu";

import { Cargando } from './base/Estados';
import { Celda, claseDeCelda } from './base/Celda';
import { esNumerica, tiposDeColumnas } from '../utils/celda';
const TablePreviewModal = ({ tableName, schema, onClose }) => {
    const [data, setData] = useState([]);
    const [columns, setColumns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            setError(null);
            try {
                // Schema-qualified reference — handles tables outside the default `main` schema
                const ref = schema ? `"${schema}"."${tableName}"` : `"${tableName}"`;
                const query = `SELECT * FROM ${ref} LIMIT 50;`;
                const response = await fetch(`${API_BASE}/api/query`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ query })
                });

                if (!response.ok) {
                    const errData = await response.json();
                    throw new Error(errData.error || 'Failed to fetch preview');
                }

                const result = await response.json();
                if (result.data && result.data.length > 0) {
                    setColumns(Object.keys(result.data[0]));
                    setData(result.data);
                } else {
                    setData([]);
                }
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        if (tableName) {
            fetchData();
        }
    }, [tableName, schema]);

    // Handle Escape key
    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [onClose]);

    // Sistema de diseño S4: la vista previa no trae el tipo; se deduce de los valores.
    const tipos = tiposDeColumnas(data, columns);
    return (
        <div className="modal-overlay" style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'var(--overlay-bg)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 'var(--z-dialogo)',

        }} onClick={onClose}>
            <div className="modal-panel" style={{
                backgroundColor: 'var(--surface-overlay)',
                color: 'var(--text-secondary)',
                width: '90%',
                height: '80%',
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: 'var(--shadow-lg)',
                border: '1px solid var(--border-default)'
            }} onClick={e => e.stopPropagation()}>

                {/* Header */}
                <div style={{
                    padding: '16px 20px',
                    borderBottom: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: 'var(--surface-raised)',
                    borderTopLeftRadius: '12px',
                    borderTopRightRadius: '12px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <LuSearch size={18} />
                        <h2 style={{ margin: 0, fontSize: '14px', fontWeight: '500' }}>
                            Preview: <span style={{ color: 'var(--accent-color-user)', fontFamily: 'monospace' }}>{tableName}</span>
                        </h2>
                        <span style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginLeft: '8px' }}>
                            (First 50 rows)
                        </span>
                    </div>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-secondary)',
                            fontSize: '20px',
                            cursor: 'pointer',
                            padding: '0 6px',
                            display: 'flex',
                            alignItems: 'center'
                        }}
                    >
                        <LuX size={20} />
                    </button>
                </div>

                {/* Content */}
                <div style={{ flex: 1, overflow: 'auto', padding: '0' }}>
                    {loading && (
                        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)' }}>
                            <Cargando texto="Loading preview…" />
                        </div>
                    )}

                    {error && (
                        <div style={{ padding: '20px', color: 'var(--feedback-error-text)' }}>
                            Error: {error}
                        </div>
                    )}

                    {!loading && !error && data.length === 0 && (
                        <div style={{ padding: '20px', color: 'var(--text-tertiary)', fontStyle: 'italic' }}>
                            Table is empty.
                        </div>
                    )}

                    {!loading && !error && data.length > 0 && (
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', fontFamily: 'Consolas, Monaco, monospace' }}>
                            <thead style={{ position: 'sticky', top: 0, backgroundColor: 'var(--header-bg)', zIndex: 1, boxShadow: 'var(--shadow-sm)' }}>
                                <tr>
                                    {columns.map(col => (
                                        <th key={col} style={{
                                            textAlign: esNumerica(tipos[col]) ? 'right' : 'left',
                                            padding: '8px 12px',
                                            borderBottom: '1px solid var(--border-color)',
                                            backgroundColor: 'var(--header-bg)',
                                            textTransform: 'uppercase',
                                            color: 'var(--accent-color-user)',
                                            whiteSpace: 'nowrap'
                                        }}>
                                            {col}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((row, idx) => (
                                    <tr key={idx} style={{ backgroundColor: idx % 2 === 0 ? 'var(--panel-bg)' : 'var(--input-bg)' }}>
                                        {columns.map(col => (
                                            <td key={`${idx}-${col}`} className={claseDeCelda(tipos[col])} style={{
                                                padding: '6px 12px',
                                                borderBottom: '1px solid var(--border-color)',
                                                whiteSpace: 'nowrap',
                                                maxWidth: '300px',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis', color: 'var(--text-primary)' }}>
                                                <Celda valor={row[col]} tipo={tipos[col]} />
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TablePreviewModal;
