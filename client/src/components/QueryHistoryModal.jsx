import { API_BASE } from '../api.js';
import { useState, useEffect, useRef } from 'react';
import { LuX, LuClipboard, LuStar, LuHistory, LuBookmark } from "react-icons/lu";
import { useEscape } from '../hooks/useEscape';

import { Cargando } from './base/Estados';
const QueryHistoryModal = ({ isOpen, onClose, onSelect }) => {
    useEscape(onClose, isOpen);
    const [history, setHistory] = useState([]);
    const [bookmarks, setBookmarks] = useState([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [viewTab, setViewTab] = useState('history'); // 'history' | 'bookmarks'

    useEffect(() => {
        if (isOpen) {
            fetchHistory();
            fetchBookmarks();
        }
    }, [isOpen]);

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const response = await fetch(`${API_BASE}/api/db/history`);
            const data = await response.json();
            if (Array.isArray(data)) {
                setHistory(data);
            }
        } catch (e) {
            console.error("Failed to fetch history", e);
        } finally {
            setLoading(false);
        }
    };

    const fetchBookmarks = async () => {
        try {
            const response = await fetch(`${API_BASE}/api/bookmarks`);
            const data = await response.json();
            if (Array.isArray(data)) setBookmarks(data);
        } catch (e) { /* silent */ }
    };

    const toggleBookmark = async (query, e) => {
        e.stopPropagation();
        const exists = bookmarks.find(b => b.query === query);
        let updated;
        if (exists) {
            updated = bookmarks.filter(b => b.query !== query);
        } else {
            updated = [...bookmarks, { query, bookmarkedAt: new Date().toISOString() }];
        }
        setBookmarks(updated);
        try {
            await fetch(`${API_BASE}/api/bookmarks`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updated),
            });
        } catch (e) { /* silent */ }
    };

    const removeBookmark = async (query, e) => {
        e.stopPropagation();
        const updated = bookmarks.filter(b => b.query !== query);
        setBookmarks(updated);
        try {
            await fetch(`${API_BASE}/api/bookmarks`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updated),
            });
        } catch (e) { /* silent */ }
    };

    const isBookmarked = (query) => bookmarks.some(b => b.query === query);

    const formatDate = (dateString) => {
        if (!dateString) return '';
        return new Date(dateString).toLocaleString();
    };

    const q = search.toLowerCase();
    const filteredHistory = history.filter(h =>
        h.query.toLowerCase().includes(q)
    );
    const filteredBookmarks = bookmarks.filter(b =>
        b.query.toLowerCase().includes(q)
    );

    const handleCopy = (text, e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
    };

    if (!isOpen) return null;

    const activeList = viewTab === 'history' ? filteredHistory : filteredBookmarks;

    return (
        <div className="modal-overlay" style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'var(--overlay-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 'var(--z-dialogo)',

        }} onClick={onClose}>
            <div className="modal-panel" style={{
                backgroundColor: 'var(--surface-overlay)', width: '800px', height: '600px',
                borderRadius: '12px', border: '1px solid var(--border-default)',
                display: 'flex', flexDirection: 'column', overflow: 'hidden',
                color: 'var(--text-secondary)', fontFamily: 'inherit', boxShadow: 'var(--shadow-lg)'
            }} onClick={e => e.stopPropagation()}>

                {/* Header */}
                <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--surface-raised)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <h2 style={{ margin: 0, fontSize: '14px', color: 'var(--text-active)' }}>
                            {viewTab === 'history' ? 'Query history' : 'Bookmarked queries'}
                        </h2>
                        {/* Tab Switcher */}
                        <div style={{ display: 'flex', backgroundColor: 'var(--input-bg)', borderRadius: '4px', padding: '2px', border: '1px solid var(--border-color)' }}>
                            <button
                                onClick={() => setViewTab('history')}
                                style={{ padding: '4px 12px', border: 'none', cursor: 'pointer', fontSize: '11px', fontWeight: '600', backgroundColor: viewTab === 'history' ? 'var(--accent-color-user)' : 'transparent', color: viewTab === 'history' ? 'var(--button-text-color)' : 'var(--text-muted)', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}
                            >
                                <LuHistory size={12} /> History
                            </button>
                            <button
                                onClick={() => setViewTab('bookmarks')}
                                style={{ padding: '4px 12px', border: 'none', cursor: 'pointer', fontSize: '11px', fontWeight: '600', backgroundColor: viewTab === 'bookmarks' ? 'var(--accent-color-user)' : 'transparent', color: viewTab === 'bookmarks' ? 'var(--button-text-color)' : 'var(--text-muted)', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}
                            >
                                <LuBookmark size={12} /> Bookmarks{bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}
                            </button>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                            type="text"
                            placeholder="Search…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            style={{ padding: '6px 12px', borderRadius: '4px', border: '1px solid var(--border-color)', backgroundColor: 'var(--input-bg)', color: 'var(--text-active)', fontSize: '13px' }}
                        />
                        <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '16px' }}>✕</button>
                    </div>
                </div>

                {/* List */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '0' }}>
                    {loading && viewTab === 'history' && <Cargando texto="Loading history…" />}
                    {!loading && activeList.length === 0 && (
                        <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                            {viewTab === 'history' ? 'No history found (RW mode required)' : 'No bookmarked queries yet. Star ⭐ queries from the History tab.'}
                        </div>
                    )}

                    {!loading && activeList.map((item, index) => {
                        const query = item.query;
                        const date = viewTab === 'history' ? item.executed_at : item.bookmarkedAt;
                        const starred = isBookmarked(query);

                        return (
                            <div key={index} style={{
                                padding: '12px 20px',
                                borderBottom: '1px solid var(--border-color)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '4px',
                                cursor: 'pointer',
                                transition: 'background 0.2s'
                            }}
                                className="qh-row"
                                onClick={() => {
                                    if (onSelect) {
                                        onSelect(query);
                                        onClose();
                                    }
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)' }}>
                                    <span>{formatDate(date)}</span>
                                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                        {viewTab === 'history' ? (
                                            <button
                                                onClick={(e) => toggleBookmark(query, e)}
                                                title={starred ? "Remove bookmark" : "Bookmark this query"}
                                                style={{ background: 'transparent', border: 'none', color: starred ? 'var(--color-warning)' : 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', transition: 'color 120ms ease' }}
                                            >
                                                <LuStar size={14} fill={starred ? 'var(--color-warning)' : 'none'} />
                                            </button>
                                        ) : (
                                            <button
                                                onClick={(e) => removeBookmark(query, e)}
                                                title="Remove bookmark"
                                                style={{ background: 'transparent', border: 'none', color: 'var(--color-warning)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                                            >
                                                <LuStar size={14} fill="var(--color-warning)" />
                                            </button>
                                        )}
                                        <button
                                            onClick={(e) => handleCopy(query, e)}
                                            title="Copy to clipboard"
                                            style={{ background: 'transparent', border: 'none', color: 'var(--accent-color-user)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                                        >
                                            <LuClipboard size={14} />
                                        </button>
                                    </div>
                                </div>
                                <div style={{
                                    fontFamily: "'JetBrains Mono', monospace",
                                    fontSize: '13px',
                                    color: 'var(--text-color)',
                                    whiteSpace: 'pre-wrap',
                                    maxHeight: '100px',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    position: 'relative'
                                }}>
                                    {query}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Footer */}
                <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', backgroundColor: 'var(--surface-raised)', fontSize: '12px', color: 'var(--text-tertiary)', textAlign: 'right' }}>
                    {viewTab === 'history'
                        ? 'Auto-prunes records older than 30 days. Click to insert query. ⭐ to bookmark.'
                        : `${bookmarks.length} bookmarked quer${bookmarks.length !== 1 ? 'ies' : 'y'}. Click to insert.`
                    }
                </div>
            </div>
        </div >
    );
};

export default QueryHistoryModal;
