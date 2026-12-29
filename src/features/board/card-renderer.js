import { contentTypeLabel } from './board-filters.js';

export function renderCard(c, { brands, columns, wsMembers }) {
    const b = brands.find(x => x.id === c.bId) || { n: '' };
    const cl = columns;
    const ci = cl.findIndex(x => x.id === c.status);
    let urgBadge = '';
    if (c.urgency === 'high') urgBadge = '<span class="tbadge priority-badge">Mendesak</span>';
    else if (c.urgency === 'med') urgBadge = '<span class="tbadge priority-badge">Penting</span>';
    else if (c.urgency === 'low') urgBadge = '<span class="tbadge priority-badge">Santai</span>';

    let objBadge = '';
    if (c.type !== 'Catatan' && c.type !== 'To-Do') {
        const obj = c.objective || 'Konten';
        if (obj === 'Ads') objBadge = '<span class="tbadge" style="background:#FFF3CD;color:#D85A30;">Ads</span>';
        else if (obj === 'Campaign') objBadge = '<span class="tbadge" style="background:#FCE4EC;color:#D81B60;">Campaign</span>';
        else if (obj === 'Boost') objBadge = '<span class="tbadge" style="background:#E3F2FD;color:#1976D2;">Boost</span>';
    }

    let dateStyle = 'color:var(--text-light);';
    let alert = '';
    if (c.type !== 'Catatan' && c.type !== 'To-Do' && c.date && ci < cl.length - 1) {
        const diff = (new Date(c.date + 'T' + (c.time || '23:59')) - new Date()) / 36e5;
        if (diff < 0) {
            dateStyle = 'color:#e24b4a;font-weight:700;';
            alert = '<span style="color:#e24b4a;font-size:10px;margin-left:4px;">Terlambat</span>';
        } else if (diff <= 24) {
            dateStyle = 'color:#D85A30;font-weight:700;';
            alert = '<span style="color:#D85A30;font-size:10px;margin-left:4px;">H-1</span>';
        }
    }

    const dt = c.type !== 'Catatan' && c.type !== 'To-Do' && c.date
        ? `<div style="display:flex;align-items:center; margin-bottom:10px;">${c.week ? `<span style="font-size:10px;background:var(--input-bg);color:var(--text-main);padding:3px 6px;border-radius:4px;margin-right:6px;font-weight:600; border:1px solid var(--input-border);">P${c.week}</span>` : ''}<span style="font-size:11px;${dateStyle}">${new Date(c.date).getDate()}/${new Date(c.date).getMonth() + 1}</span><span style="font-size:11px;${dateStyle};margin-left:4px;">${c.time || ''}</span>${alert}</div>`
        : '';
    const prog = c.steps && c.steps.length
        ? `<div class="c-prog-bg"><div class="c-prog-fill" style="width:${Math.round(c.steps.filter(s => s.done).length / c.steps.length * 100)}%"></div></div><div class="c-prog-text">${c.steps.filter(s => s.done).length}/${c.steps.length} Sub-task Selesai</div>`
        : '';
    const typeClass = c.type === 'Video' ? 'tv' : (c.type === 'Feed' || c.type === 'Desain') ? 'tf' : c.type === 'Catatan' ? 'tc' : c.type === 'To-Do' ? 'tt' : 'ts';

    let picHtml = '';
    if (c.assignee && wsMembers[c.assignee]) {
        const picUser = wsMembers[c.assignee];
        let avaImg = '';
        if (picUser.photoURL) {
            avaImg = `<img src="${picUser.photoURL}" class="pic-avatar-mini" title="PIC: ${picUser.name}" onerror="this.outerHTML='<div class=\\'pic-avatar-mini\\' title=\\'PIC: ${picUser.name}\\'>${picUser.name.charAt(0).toUpperCase()}</div>'">`;
        } else {
            avaImg = `<div class="pic-avatar-mini" title="PIC: ${picUser.name}">${picUser.name.charAt(0).toUpperCase()}</div>`;
        }
        picHtml = `<div style="display:flex; align-items:center; gap:6px;">${avaImg} <span style="font-size:11px; font-weight:700; color:var(--text-muted);">${picUser.name}</span></div>`;
    }

    let sheetLink = '';
    if (typeof c.sourceUrl === 'string') {
        try {
            const sourceUrl = new URL(c.sourceUrl);
            if (sourceUrl.protocol === 'https:' &&
                sourceUrl.hostname === 'docs.google.com' &&
                sourceUrl.pathname.startsWith('/spreadsheets/d/')) {
                const safeHref = sourceUrl.href.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
                sheetLink = `<a class="source-sheet-link" href="${safeHref}" target="_blank" rel="noopener noreferrer" draggable="false" title="Buka baris sumber di Google Sheets" onclick="event.stopPropagation()" onmousedown="event.stopPropagation()"><span class="material-symbols-outlined" aria-hidden="true">open_in_new</span>Sheet</a>`;
            }
        } catch (error) {
            console.warn('Invalid source sheet URL on card:', c.id);
        }
    }

    return `<div class="card" data-id="${c.id}" draggable="true" ondragstart="dragCard(event,'${c.id}')" ondragend="dragEndCard(event)" ondragover="allowDrop(event); dragOverCard(event,'${c.id}')" ondragleave="dragLeaveCard(event)" ondrop="dropOnCard(event,'${c.id}')" onclick="selCard('${c.id}')" oncontextmenu="showCtxMenu(event,'card','${c.id}')"><div class="card-badges"><span class="tbadge ${typeClass}">${contentTypeLabel(c.type)}</span>${objBadge}${urgBadge}${sheetLink}</div>${dt}<div class="card-title">${c.title}</div>${prog}<div class="card-foot" style="justify-content:space-between;"><div style="display:flex; align-items:center; gap:0; overflow:hidden;"><span class="cfoot-name" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${b.n || 'Umum'}</span></div>${picHtml}</div></div>`;
}
