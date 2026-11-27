import React from 'react';
import ResultsTable from './ResultsTable';
import { useEscape } from '../hooks/useEscape';

const DebugResultModal = ({ isOpen, onClose, cteName, result, query }) => {
    useEscape(onClose, isOpen);
    if (!isOpen) return null;

    return (
        <div className="modal-overlay" style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'var(--overlay-bg)', zIndex: 'var(--z-dialogo)',
            display: 'flex', justifyContent: 'center', alignItems: 'center',

        }}>
            <div className="modal-panel" style={{
                width: '90%', height: '80%', backgroundColor: 'var(--surface-overlay)',
                borderRadius: '12px', display: 'flex', flexDirection: 'column',
                boxShadow: 'var(--shadow-lg)', border: '1px solid var(--border-default)'
            }}>
                <div style={{
                    padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    backgroundColor: 'var(--surface-raised)'
                }}>
                    <h3 style={{ margin: 0, color: 'var(--text-active)', fontSize: '14px' }}>
                        Debugging CTE: <span style={{ color: 'var(--accent-color-user)' }}>{cteName}</span>
                    </h3>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'transparent', border: 'none', color: 'var(--text-muted)',
                            fontSize: '24px', cursor: 'pointer'
                        }}
                    >
                        ×
                    </button>
                </div>

                <div style={{ flex: 1, overflow: 'hidden', padding: '12px' }}>
                    {result ? (
                        <>
                            {result.error ? (
                                <div style={{ color: 'var(--color-error)', padding: '20px' }}>
                                    Error executing CTE: {result.error}
                                </div>
                            ) : (
                                <ResultsTable
                                    data={result.data}
                                    types={result.types}
                                    executionTime={result.executionTime}
                                    query={query}
                                />
                            )}
                        </>
                    ) : (
                        <div style={{ padding: '20px', color: 'var(--text-muted)' }}>Running...</div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DebugResultModal;
