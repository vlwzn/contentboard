export function renderCreatorListView(creators) {
    if (creators.length === 0) {
        return '<div class="empty" style="padding:16px;">Belum ada nama PJ Ide yang ditambahkan.</div>';
    }

    return creators.map(c => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 4px; border-bottom:1px solid var(--input-border);">
            <div style="font-weight:600; color:var(--text-main); font-size:13px;">
                <span class="pic-avatar-mini" style="display:inline-flex; width:20px; height:20px; font-size:9px; margin-right:6px; vertical-align:middle;">${c.name.charAt(0).toUpperCase()}</span> 
                ${c.name}
            </div>
            <div style="display:flex; gap:6px;">
                <button class="btn-c" style="padding:4px 8px; font-size:11px;" onclick="editCreator('${c.id}')">Edit</button>
                <button class="btn-c" style="padding:4px 8px; font-size:11px; color:#e24b4a; border-color:rgba(226,75,74,0.3); background:rgba(226,75,74,0.05);" onclick="delCreator('${c.id}')">Hapus</button>
            </div>
        </div>
    `).join('');
}

export function renderTeamListView({ members, userId, isOwner }) {
    let html = '';
    for (let id in members) {
        const isMe = id === userId;
        const canRemove = isOwner && !isMe;
        const mem = members[id];
        const avaNode = mem.photoURL ? `<img src="${mem.photoURL}" class="pic-avatar-mini" style="margin:0; border:none; object-fit:cover;" onerror="this.outerHTML='<div class=\\'pic-avatar-mini\\' style=\\'margin:0;\\'>${mem.name.charAt(0).toUpperCase()}</div>'"/>` : `<div class="pic-avatar-mini" style="margin:0;">${mem.name.charAt(0).toUpperCase()}</div>`;
        html += `<div style="display:flex; justify-content:space-between; align-items:center; padding:12px 0; border-bottom:1px solid var(--input-border);">
            <div style="display:flex; align-items:center; gap:10px;">
                ${avaNode}
                <div style="font-weight:600; color:var(--text-main); font-size:13px;">${mem.name} ${isMe ? '<span style="color:var(--primary);">(Anda)</span>' : ''}</div>
            </div>
            ${canRemove ? `<button class="btn-c" style="padding:6px 12px; font-size:11px; color:#e24b4a; border-color:rgba(226,75,74,0.3); background:rgba(226,75,74,0.05);" onclick="removeMember('${id}')">Keluarkan</button>` : ''}
        </div>`;
    }
    return html || '<div class="empty">Belum ada anggota.</div>';
}

export function renderCreatorDropdownOptions(creators) {
    let selectOptions = `<option value="">Belum Ada PJ Ide</option>`;
    let filterOptions = `<option value="all">Semua PJ Ide</option><option value="unassigned">Belum Ada PJ</option>`;
    creators.forEach(c => {
        selectOptions += `<option value="${c.id}">${c.name}</option>`;
        filterOptions += `<option value="${c.id}">${c.name}</option>`;
    });

    selectOptions += `<option disabled>──────────</option><option value="manage_creator">Kelola Nama PJ...</option>`;
    return { selectOptions, filterOptions };
}

export function renderAssigneeDropdownOptions(members) {
    let options = `<option value="">Belum Ada PIC</option>`;
    for (let id in members) {
        options += `<option value="${id}">${members[id].name}</option>`;
    }
    return options;
}
