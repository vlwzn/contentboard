export function renderBoardColumns(columns, visibleCards, sortBy, collapsedState, renderCard) {
    const columnHtml = columns.map(col => {
        const cards = visibleCards.filter(card => card.status === col.id);
        if (sortBy !== 'manual') {
            cards.sort((a, b) => {
                if (sortBy === 'date-asc') return new Date(a.date || '9999') - new Date(b.date || '9999');
                if (sortBy === 'date-desc') return new Date(b.date || '0000') - new Date(a.date || '0000');
                if (sortBy === 'newest') {
                    const dateA = new Date(a.date || '0000').getTime();
                    const dateB = new Date(b.date || '0000').getTime();
                    if (dateA !== dateB) return dateB - dateA;
                    return b.id.localeCompare(a.id);
                }
                return a.type.localeCompare(b.type);
            });
        }

        if (collapsedState[col.id] || false) {
            return `<div class="col collapsed" data-column-id="${col.id}" data-drop-card="${col.id}"><div class="collapsed-head" data-column-header data-column-id="${col.id}" style="--col-color:${col.c}" draggable="true"><button class="col-toggle">▶</button><span class="col-lbl-vert">${col.lbl}</span><span class="col-cnt" style="transform:rotate(90deg); margin-top:8px; margin-bottom:12px;">${cards.length}</span></div></div>`;
        }

        return `<div class="col" data-column-id="${col.id}" data-drop-card="${col.id}"><div class="col-head" data-column-header data-column-id="${col.id}" draggable="true" style="border-top:4px solid ${col.c}; cursor:grab;"><span class="col-drag-handle" style="color:var(--text-light); margin-right:4px;">⠿</span><span class="col-lbl">${col.lbl}</span><span class="col-cnt">${cards.length}</span><button class="col-toggle" style="margin-left:auto;">◀</button></div><div class="col-body" data-col-id="${col.id}">${cards.length ? cards.map(renderCard).join('') : '<div class="empty">Kosong</div>'}</div></div>`;
    }).join('');

    return columnHtml + '<div class="col" style="justify-content:center; width:280px;"><button class="add-col-btn" style="height:120px;">+ Tambah Status/Kolom</button></div>';
}
