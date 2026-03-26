import React, { useState } from 'react';
import { useNotesStore } from '../../store/notesStore';
import { Book, Folder, FileText, Plus, Minus, ChevronRight, ChevronDown, Menu, Search, X, Info as InfoIcon } from 'lucide-react';

const NotesSidebar: React.FC = () => {
    const {
        folders, sections, pages, folderOrder,
        activeFolderId, activeSectionId, activePageId,
        setActiveFolder, setActiveSection, setActivePage,
        addFolder, addSection, addPage, setFullLineage,
        renameFolder, deleteFolder,
        renameSection, deleteSection, copySection, moveSection, reorderSections,
        renamePage, deletePage, movePage, reorderPages, copyPage,
        isDarkMode
    } = useNotesStore();

    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);
    const [activeTab, setActiveTab] = useState<'browse' | 'search'>('browse');
    const [searchQuery, setSearchQuery] = useState('');
    
    const [contextMenu, setContextMenu] = useState<{ x: number, y: number, folderId: string } | null>(null);
    const [sectionContextMenu, setSectionContextMenu] = useState<{ x: number, y: number, sectionId: string } | null>(null);
    const [pageContextMenu, setPageContextMenu] = useState<{ x: number, y: number, pageId: string, sectionId: string } | null>(null);
    const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
    const [renamingSectionId, setRenamingSectionId] = useState<string | null>(null);
    const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
    const [renameInput, setRenameInput] = useState('');
    const [renameSectionInput, setRenameSectionInput] = useState('');
    const [renamePageInput, setRenamePageInput] = useState('');
    const [copyPageToMenu, setCopyPageToMenu] = useState<{ x: number, y: number, pageId: string } | null>(null);
    const [copySectionToMenu, setCopySectionToMenu] = useState<{ x: number, y: number, sectionId: string } | null>(null);
    const [draggedPageId, setDraggedPageId] = useState<string | null>(null);
    const [dragOverPageId, setDragOverPageId] = useState<string | null>(null);
    const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
    const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);

    const folderListRef = React.useRef<HTMLDivElement>(null);
    const sectionListRef = React.useRef<HTMLDivElement>(null);
    const pageListRef = React.useRef<HTMLDivElement>(null);
    const scrollInterval = React.useRef<Record<string, number | null>>({});

    const startAutoScroll = (ref: React.RefObject<HTMLDivElement>, direction: 'left' | 'right') => {
        if (!ref.current || scrollInterval.current[ref.current.id]) return;

        const scroll = () => {
            if (ref.current) {
                ref.current.scrollLeft += (direction === 'right' ? 8 : -8);
                scrollInterval.current[ref.current!.id] = requestAnimationFrame(scroll);
            }
        };
        scrollInterval.current[ref.current.id] = requestAnimationFrame(scroll);
    };

    const stopAutoScroll = (refId: string) => {
        if (scrollInterval.current[refId]) {
            cancelAnimationFrame(scrollInterval.current[refId]!);
            scrollInterval.current[refId] = null;
        }
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>, ref: React.RefObject<HTMLDivElement>) => {
        if (!ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const width = rect.width;
        const hotZone = 60; // pixels from edge

        if (x > width - hotZone) {
            startAutoScroll(ref, 'right');
        } else if (x < hotZone) {
            startAutoScroll(ref, 'left');
        } else {
            stopAutoScroll(ref.current.id);
        }
    };

    React.useEffect(() => {
        const handleWheel = (e: WheelEvent) => {
            if (e.deltaY !== 0) {
                const target = e.currentTarget as HTMLDivElement;
                if (target) {
                    e.preventDefault();
                    target.scrollLeft += e.deltaY;
                }
            }
        };

        const refs = [folderListRef, sectionListRef, pageListRef];
        refs.forEach(ref => {
            if (ref.current) {
                ref.current.addEventListener('wheel', handleWheel, { passive: false });
            }
        });

        return () => {
            refs.forEach(ref => {
                if (ref.current) {
                    ref.current.removeEventListener('wheel', handleWheel);
                }
            });
        };
    }, []);

    React.useEffect(() => {
        const handleClickOutside = () => {
            setContextMenu(null);
            setSectionContextMenu(null);
            setPageContextMenu(null);
            setCopyPageToMenu(null);
            setCopySectionToMenu(null);
        };
        window.addEventListener('click', handleClickOutside);
        return () => window.removeEventListener('click', handleClickOutside);
    }, []);

    const activeFolder = activeFolderId ? folders[activeFolderId] : null;
    const activeSection = activeSectionId ? sections[activeSectionId] : null;
    const activePage = activePageId ? pages[activePageId] : null;

    // Search results calculation
    const getSearchResults = () => {
        if (!searchQuery.trim()) return [];
        const query = searchQuery.toLowerCase();
        const results: Array<{ type: 'folder' | 'section' | 'page', id: string, name: string, path: string, folderId: string, sectionId?: string, pageId?: string }> = [];

        Object.values(folders).forEach(f => {
            if (f.name.toLowerCase().includes(query)) {
                results.push({ type: 'folder', id: f.id, name: f.name, path: f.name, folderId: f.id });
            }
            f.sections.forEach(sid => {
                const s = sections[sid];
                if (!s) return;
                if (s.name.toLowerCase().includes(query)) {
                    results.push({ type: 'section', id: s.id, name: s.name, path: `${f.name} > ${s.name}`, folderId: f.id, sectionId: s.id });
                }
                s.pages.forEach(pid => {
                    const p = pages[pid];
                    if (!p) return;
                    if (p.title.toLowerCase().includes(query) || p.content.toLowerCase().includes(query)) {
                        results.push({ type: 'page', id: p.id, name: p.title || 'Untitled Page', path: `${f.name} > ${s.name}`, folderId: f.id, sectionId: s.id, pageId: p.id });
                    }
                });
            });
        });
        return results;
    };

    const searchResults = getSearchResults();

    const breadcrumbText = `${activeFolder?.name || 'No Folder'}, ${activeSection?.name || 'No Section'}, ${activePage?.title || 'No Page'}`;

    return (
        <div style={{ 
            ...styles.navContainer, 
            backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff',
            borderBottom: isDarkMode ? '1px solid #333333' : '1px solid #e1dfdd',
            height: isMinimized ? '40px' : 'auto',
        }}>
            {/* Top Bar (Menu & Search Toggle & Minimize) */}
            <div style={{ ...styles.topBar, height: isMinimized ? '40px' : 'auto' }}>
                <div style={styles.userLogo}>MM</div>
                {!isMinimized && (
                    <button
                        style={styles.navIconBtn}
                        onClick={() => { setActiveTab(prev => prev === 'search' ? 'browse' : 'search'); }}
                    >
                        <Search size={20} color="#ffffff" />
                    </button>
                )}
                <button
                    style={styles.navIconBtn}
                    onClick={() => setIsMinimized(!isMinimized)}
                >
                    {isMinimized ? <Plus size={20} color="#ffffff" /> : <Minus size={20} color="#ffffff" />}
                </button>
            </div>

            {/* Horizontal Navigation Rows */}
            {isMinimized ? (
                <div style={{ ...styles.minimizedView, backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff' }}>
                    <span style={{ ...styles.breadcrumbText, color: isDarkMode ? '#f3f2f1' : '#323130' }}>{breadcrumbText}</span>
                </div>
            ) : activeTab === 'search' ? (
                <div style={{ ...styles.searchRow, backgroundColor: isDarkMode ? '#252423' : '#faf9f8' }}>
                    <div style={{ 
                        ...styles.searchInputWrapper, 
                        backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
                        borderColor: isDarkMode ? '#3b3a39' : '#d1cfd0'
                    }}>
                        <Search size={16} color={isDarkMode ? '#a19f9d' : '#605e5c'} />
                        <input
                            autoFocus
                            style={{ ...styles.searchInput, color: isDarkMode ? '#f3f2f1' : '#323130' }}
                            placeholder="Search folders, sections, pages..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                            <button style={styles.clearSearchBtn} onClick={() => setSearchQuery('')}>
                                <X size={14} />
                            </button>
                        )}
                    </div>
                    <div style={styles.searchResultsPanel}>
                        {searchResults.length > 0 && searchResults.map(result => (
                            <div
                                key={`${result.type}-${result.id}`}
                                style={styles.searchResultItem}
                                onClick={() => {
                                    setFullLineage(result.folderId, result.sectionId || null, result.pageId || null);
                                    setActiveTab('browse');
                                }}
                            >
                                <span style={styles.searchResultName}>{result.name}</span>
                                <span style={styles.searchResultPath}>({result.path})</span>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <div style={styles.rowsContainer}>
                    {/* Folders Row */}
                    <div style={{ ...styles.navRow, borderBottomColor: isDarkMode ? '#333333' : '#f3f3f3' }}>
                        <div style={styles.rowLabel}>Folders ({folderOrder.length})</div>
                        <div 
                            id="folder-list"
                            style={styles.itemList} 
                            ref={folderListRef} 
                            className="thin-horizontal-scrollbar"
                            onMouseMove={(e) => handleMouseMove(e, folderListRef)}
                            onMouseLeave={() => stopAutoScroll('folder-list')}
                        >
                            {folderOrder.map(id => (
                                <button
                                    key={id}
                                    style={{
                                        ...styles.navItem,
                                        backgroundColor: activeFolderId === id ? '#d4af37' : 'transparent',
                                        color: activeFolderId === id ? '#ffffff' : (isDarkMode ? '#f3f2f1' : '#323130'),
                                        fontWeight: activeFolderId === id ? 600 : 400
                                    }}
                                    onClick={() => setActiveFolder(id)}
                                    onContextMenu={(e) => {
                                        e.preventDefault();
                                        setContextMenu({ x: e.clientX, y: e.clientY, folderId: id });
                                    }}
                                >
                                    {renamingFolderId === id ? (
                                        <input
                                            autoFocus
                                            value={renameInput}
                                            onChange={(e) => setRenameInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    if (renameInput.trim()) renameFolder(id, renameInput.trim());
                                                    setRenamingFolderId(null);
                                                }
                                                if (e.key === 'Escape') {
                                                    setRenamingFolderId(null);
                                                }
                                            }}
                                            onBlur={() => {
                                                if (renameInput.trim()) renameFolder(id, renameInput.trim());
                                                setRenamingFolderId(null);
                                            }}
                                            style={{
                                                border: 'none', background: 'transparent', outline: 'none', color: 'inherit',
                                                fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit', maxWidth: '100px'
                                            }}
                                        />
                                    ) : (
                                        folders[id].name
                                    )}
                                </button>
                            ))}
                            <button style={styles.addRowBtn} onClick={() => addFolder(`Folder ${Object.keys(folders).length + 1}`)}>
                                <Plus size={14} />
                            </button>
                        </div>
                    </div>

                    {/* Sections Row */}
                    <div style={{ ...styles.navRow, borderBottomColor: isDarkMode ? '#333333' : '#f3f3f3' }}>
                        <div style={styles.rowLabel}>Sections ({activeFolder?.sections.length || 0})</div>
                        <div 
                            id="section-list"
                            style={styles.itemList} 
                            ref={sectionListRef} 
                            className="thin-horizontal-scrollbar"
                            onMouseMove={(e) => handleMouseMove(e, sectionListRef)}
                            onMouseLeave={() => stopAutoScroll('section-list')}
                        >
                            {activeFolder?.sections.map(id => (
                                <button
                                    key={id}
                                    draggable={!renamingSectionId}
                                    style={{
                                        ...styles.navItem,
                                        backgroundColor: activeSectionId === id ? '#d4af37' : 'transparent',
                                        color: activeSectionId === id ? '#ffffff' : (isDarkMode ? '#f3f2f1' : '#323130'),
                                        fontWeight: activeSectionId === id ? 600 : 400,
                                        opacity: draggedSectionId === id ? 0.5 : 1,
                                        borderLeft: dragOverSectionId === id && draggedSectionId !== id ? '2px solid #d4af37' : 'none',
                                    }}
                                    onClick={() => setActiveSection(id)}
                                    onContextMenu={(e) => {
                                        e.preventDefault();
                                        setSectionContextMenu({ x: e.clientX, y: e.clientY, sectionId: id });
                                    }}
                                    onDragStart={(e) => {
                                        setDraggedSectionId(id);
                                        e.dataTransfer.effectAllowed = 'move';
                                    }}
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setDragOverSectionId(id);
                                    }}
                                    onDragEnd={() => {
                                        setDraggedSectionId(null);
                                        setDragOverSectionId(null);
                                    }}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        if (draggedSectionId && draggedSectionId !== id && activeFolder) {
                                            const newSectionOrder = [...activeFolder.sections];
                                            const oldIndex = newSectionOrder.indexOf(draggedSectionId);
                                            const newIndex = newSectionOrder.indexOf(id);
                                            
                                            if (oldIndex !== -1 && newIndex !== -1) {
                                                newSectionOrder.splice(oldIndex, 1);
                                                newSectionOrder.splice(newIndex, 0, draggedSectionId);
                                                reorderSections(activeFolder.id, newSectionOrder);
                                            }
                                        }
                                        setDraggedSectionId(null);
                                        setDragOverSectionId(null);
                                    }}
                                >
                                    {renamingSectionId === id ? (
                                        <input
                                            autoFocus
                                            value={renameSectionInput}
                                            onChange={(e) => setRenameSectionInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    if (renameSectionInput.trim()) renameSection(id, renameSectionInput.trim());
                                                    setRenamingSectionId(null);
                                                }
                                                if (e.key === 'Escape') {
                                                    setRenamingSectionId(null);
                                                }
                                            }}
                                            onBlur={() => {
                                                if (renameSectionInput.trim()) renameSection(id, renameSectionInput.trim());
                                                setRenamingSectionId(null);
                                            }}
                                            style={{
                                                border: 'none', background: 'transparent', outline: 'none', color: 'inherit',
                                                fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit', maxWidth: '100px'
                                            }}
                                        />
                                    ) : (
                                        sections[id].name
                                    )}
                                </button>
                            ))}
                            {activeFolder && (
                                <button style={styles.addRowBtn} onClick={() => addSection(activeFolder.id, `Section ${activeFolder.sections.length + 1}`)}>
                                    <Plus size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Pages Row */}
                    <div style={{ ...styles.navRow, borderBottomColor: isDarkMode ? '#333333' : '#f3f3f3' }}>
                        <div style={styles.rowLabel}>Pages ({activeSection?.pages.length || 0})</div>
                        <div 
                            id="page-list"
                            style={styles.itemList} 
                            ref={pageListRef} 
                            className="thin-horizontal-scrollbar"
                            onMouseMove={(e) => handleMouseMove(e, pageListRef)}
                            onMouseLeave={() => stopAutoScroll('page-list')}
                        >
                            {activeSection?.pages.map((id, index) => (
                                <button
                                    key={id}
                                    draggable={!renamingPageId}
                                    style={{
                                        ...styles.navItem,
                                        backgroundColor: activePageId === id ? '#d4af37' : 'transparent',
                                        color: activePageId === id ? '#ffffff' : (isDarkMode ? '#f3f2f1' : '#323130'),
                                        fontWeight: activePageId === id ? 600 : 400,
                                        opacity: draggedPageId === id ? 0.5 : 1,
                                        borderLeft: dragOverPageId === id && draggedPageId !== id ? '2px solid #d4af37' : 'none',
                                    }}
                                    onClick={() => setActivePage(id)}
                                    onContextMenu={(e) => {
                                        e.preventDefault();
                                        if (activeSection) {
                                            setPageContextMenu({ x: e.clientX, y: e.clientY, pageId: id, sectionId: activeSection.id });
                                        }
                                    }}
                                    onDragStart={(e) => {
                                        setDraggedPageId(id);
                                        e.dataTransfer.effectAllowed = 'move';
                                    }}
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setDragOverPageId(id);
                                    }}
                                    onDragEnd={() => {
                                        setDraggedPageId(null);
                                        setDragOverPageId(null);
                                    }}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        if (draggedPageId && draggedPageId !== id && activeSection) {
                                            const newPageOrder = [...activeSection.pages];
                                            const oldIndex = newPageOrder.indexOf(draggedPageId);
                                            const newIndex = newPageOrder.indexOf(id);
                                            
                                            if (oldIndex !== -1 && newIndex !== -1) {
                                                newPageOrder.splice(oldIndex, 1);
                                                newPageOrder.splice(newIndex, 0, draggedPageId);
                                                reorderPages(activeSection.id, newPageOrder);
                                            }
                                        }
                                        setDraggedPageId(null);
                                        setDragOverPageId(null);
                                    }}
                                >
                                    {renamingPageId === id ? (
                                        <input
                                            autoFocus
                                            value={renamePageInput}
                                            onChange={(e) => setRenamePageInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    if (renamePageInput.trim()) renamePage(id, renamePageInput.trim());
                                                    setRenamingPageId(null);
                                                }
                                                if (e.key === 'Escape') {
                                                    setRenamingPageId(null);
                                                }
                                            }}
                                            onBlur={() => {
                                                if (renamePageInput.trim()) renamePage(id, renamePageInput.trim());
                                                setRenamingPageId(null);
                                            }}
                                            style={{
                                                border: 'none', background: 'transparent', outline: 'none', color: 'inherit',
                                                fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit', maxWidth: '100px'
                                            }}
                                        />
                                    ) : (
                                        pages[id].title || 'Untitled Page'
                                    )}
                                </button>
                            ))}
                            {activeSection && (
                                <button style={styles.addRowBtn} onClick={() => addPage(activeSection.id)}>
                                    <Plus size={14} />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
            
            {contextMenu && (
                <div
                    style={{
                        position: 'fixed',
                        left: contextMenu.x,
                        top: contextMenu.y,
                        backgroundColor: '#1e1e1e',
                        color: '#eeeeee',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                        border: '1px solid #333333',
                        borderRadius: '6px',
                        padding: '4px 0',
                        zIndex: 1000,
                        minWidth: '160px',
                        fontSize: '14px',
                        fontFamily: 'inherit'
                    }}
                >
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer', borderBottom: '1px solid #333333' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#333333'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            setRenamingFolderId(contextMenu.folderId);
                            setRenameInput(folders[contextMenu.folderId].name);
                            setContextMenu(null);
                        }}
                    >
                        Rename
                    </div>
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#333333'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            deleteFolder(contextMenu.folderId);
                            setContextMenu(null);
                        }}
                    >
                        Delete Folder
                    </div>
                </div>
            )}

            {sectionContextMenu && (
                <div
                    style={{
                        position: 'fixed',
                        left: sectionContextMenu.x,
                        top: sectionContextMenu.y,
                        backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff',
                        color: isDarkMode ? '#eeeeee' : '#323130',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                        border: isDarkMode ? '1px solid #333333' : '1px solid #e1dfdd',
                        borderRadius: '6px',
                        padding: '4px 0',
                        zIndex: 1000,
                        minWidth: '180px',
                        fontSize: '14px',
                        fontFamily: 'inherit'
                    }}
                >
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            setRenamingSectionId(sectionContextMenu.sectionId);
                            setRenameSectionInput(sections[sectionContextMenu.sectionId].name);
                            setSectionContextMenu(null);
                        }}
                    >
                        Rename
                    </div>
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            if (activeFolderId) {
                                deleteSection(activeFolderId, sectionContextMenu.sectionId);
                            }
                            setSectionContextMenu(null);
                        }}
                    >
                        Delete Section and Pages
                    </div>
                    <div style={{ height: '1px', backgroundColor: isDarkMode ? '#333333' : '#e1dfdd', margin: '4px 0' }} />
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={(e) => {
                            e.stopPropagation();
                            setCopySectionToMenu({ x: sectionContextMenu.x + 180, y: sectionContextMenu.y, sectionId: sectionContextMenu.sectionId });
                            setSectionContextMenu(null);
                        }}
                    >
                        <span>Copy Section To...</span>
                        <ChevronRight size={14} />
                    </div>
                    <div style={{ height: '1px', backgroundColor: isDarkMode ? '#333333' : '#e1dfdd', margin: '4px 0' }} />
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            if (activeFolderId) {
                                moveSection(activeFolderId, sectionContextMenu.sectionId, 'left');
                            }
                            setSectionContextMenu(null);
                        }}
                    >
                        Move left
                    </div>
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            if (activeFolderId) {
                                moveSection(activeFolderId, sectionContextMenu.sectionId, 'right');
                            }
                            setSectionContextMenu(null);
                        }}
                    >
                        Move right
                    </div>
                </div>
            )}

            {copySectionToMenu && (
                <div
                    style={{
                        position: 'fixed',
                        left: copySectionToMenu.x,
                        top: copySectionToMenu.y,
                        backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff',
                        color: isDarkMode ? '#eeeeee' : '#323130',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                        border: isDarkMode ? '1px solid #333333' : '1px solid #e1dfdd',
                        borderRadius: '6px',
                        padding: '4px 0',
                        zIndex: 1001,
                        minWidth: '180px',
                        fontSize: '14px',
                        fontFamily: 'inherit',
                        maxHeight: '300px',
                        overflowY: 'auto'
                    }}
                >
                    <div style={{ padding: '4px 12px', fontSize: '11px', color: '#a19f9d', fontWeight: 600 }}>SELECT FOLDER</div>
                    {folderOrder.map(fid => (
                        <div 
                            key={fid}
                            style={{ padding: '6px 16px', cursor: 'pointer' }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            onClick={() => {
                                copySection(copySectionToMenu.sectionId, fid);
                                setCopySectionToMenu(null);
                            }}
                        >
                            {folders[fid].name}
                        </div>
                    ))}
                </div>
            )}

            {pageContextMenu && (
                <div
                    style={{
                        position: 'fixed',
                        left: pageContextMenu.x,
                        top: pageContextMenu.y,
                        backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff',
                        color: isDarkMode ? '#eeeeee' : '#323130',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                        border: isDarkMode ? '1px solid #333333' : '1px solid #e1dfdd',
                        borderRadius: '6px',
                        padding: '4px 0',
                        zIndex: 1000,
                        minWidth: '180px',
                        fontSize: '14px',
                        fontFamily: 'inherit'
                    }}
                >
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            setRenamingPageId(pageContextMenu.pageId);
                            setRenamePageInput(pages[pageContextMenu.pageId].title);
                            setPageContextMenu(null);
                        }}
                    >
                        Rename
                    </div>
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            deletePage(pageContextMenu.sectionId, pageContextMenu.pageId);
                            setPageContextMenu(null);
                        }}
                    >
                        Delete
                    </div>
                    <div style={{ height: '1px', backgroundColor: isDarkMode ? '#333333' : '#e1dfdd', margin: '4px 0' }} />
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={(e) => {
                            e.stopPropagation();
                            setCopyPageToMenu({ x: pageContextMenu.x + 180, y: pageContextMenu.y, pageId: pageContextMenu.pageId });
                            setPageContextMenu(null);
                        }}
                    >
                        <span>Copy Page To...</span>
                        <ChevronRight size={14} />
                    </div>
                    <div style={{ height: '1px', backgroundColor: isDarkMode ? '#333333' : '#e1dfdd', margin: '4px 0' }} />
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            movePage(pageContextMenu.sectionId, pageContextMenu.pageId, 'left');
                            setPageContextMenu(null);
                        }}
                    >
                        Move left
                    </div>
                    <div 
                        style={{ padding: '6px 16px', cursor: 'pointer' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onClick={() => {
                            movePage(pageContextMenu.sectionId, pageContextMenu.pageId, 'right');
                            setPageContextMenu(null);
                        }}
                    >
                        Move right
                    </div>
                </div>
            )}

            {copyPageToMenu && (
                <div
                    style={{
                        position: 'fixed',
                        left: copyPageToMenu.x,
                        top: copyPageToMenu.y,
                        backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff',
                        color: isDarkMode ? '#eeeeee' : '#323130',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                        border: isDarkMode ? '1px solid #333333' : '1px solid #e1dfdd',
                        borderRadius: '6px',
                        padding: '4px 0',
                        zIndex: 1001,
                        minWidth: '180px',
                        fontSize: '14px',
                        fontFamily: 'inherit',
                        maxHeight: '300px',
                        overflowY: 'auto'
                    }}
                >
                    <div style={{ padding: '4px 12px', fontSize: '11px', color: '#a19f9d', fontWeight: 600 }}>SELECT SECTION</div>
                    {activeFolder?.sections.map(sid => (
                        <div 
                            key={sid}
                            style={{ padding: '6px 16px', cursor: 'pointer' }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#333333' : '#f3f2f1'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            onClick={() => {
                                copyPage(copyPageToMenu.pageId, sid);
                                setCopyPageToMenu(null);
                            }}
                        >
                            {sections[sid].name}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    navContainer: {
        width: '100vw',
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e1dfdd',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'stretch',
    },
    topBar: {
        width: '40px',
        backgroundColor: '#d4af37',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '12px 0 8px 0',
        zIndex: 10,
        gap: '8px',
    },
    userLogo: {
        width: '24px',
        height: '24px',
        borderRadius: '50%',
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        color: '#d4af37',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '10px',
        fontWeight: 800,
        marginBottom: '4px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        border: '1px solid rgba(255,255,255,0.5)',
    },
    navIconBtn: {
        width: '32px',
        height: '32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        borderRadius: '4px',
    },
    minimizedView: {
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        backgroundColor: '#ffffff',
    },
    breadcrumbText: {
        fontSize: '14px',
        fontWeight: 600,
        color: '#323130',
    },
    rowsContainer: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
    },
    navRow: {
        height: '50px',
        display: 'flex',
        alignItems: 'center',
        borderBottom: '1px solid #f3f3f3',
        padding: '0 12px',
        gap: '12px',
    },
    rowLabel: {
        fontSize: '11px',
        fontWeight: 700,
        color: '#a19f9d',
        textTransform: 'uppercase',
        width: '60px',
        flexShrink: 0,
    },
    itemList: {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '4px',
        overflowX: 'scroll', // Force space allocation for scrollbar
        flex: 1,
        height: '100%',
        paddingRight: '60px', // Extra room for the + button
        paddingBottom: '8px', // Increased space for the thicker scrollbar
    },
    navItem: {
        padding: '4px 12px',
        fontSize: '13px',
        borderRadius: '4px',
        border: 'none',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        transition: 'all 0.1s',
    },
    addRowBtn: {
        background: 'rgba(212, 175, 55, 0.1)',
        border: '1px solid rgba(212, 175, 55, 0.3)',
        cursor: 'pointer',
        color: '#d4af37',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '6px',
        borderRadius: '4px',
        flexShrink: 0,
        transition: 'all 0.2s ease',
    },
    searchRow: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        padding: '8px 16px',
        backgroundColor: '#faf9f8',
    },
    searchInputWrapper: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 12px',
        backgroundColor: '#ffffff',
        border: '1px solid #d1cfd0',
        borderRadius: '4px',
    },
    searchInput: {
        flex: 1,
        border: 'none',
        outline: 'none',
        fontSize: '14px',
        color: '#323130',
        backgroundColor: 'transparent',
    },
    clearSearchBtn: {
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        color: '#a19f9d',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    searchResultsPanel: {
        marginTop: '8px',
        maxHeight: '120px',
        overflowY: 'auto',
    },
    searchResultItem: {
        padding: '6px 12px',
        fontSize: '13px',
        cursor: 'pointer',
        display: 'flex',
        gap: '8px',
        borderRadius: '4px',
    },
    searchResultName: {
        fontWeight: 600,
    },
    searchResultPath: {
        color: '#605e5c',
        fontSize: '11px',
    },
};

export default NotesSidebar;
