export function renderWorkspaceSelectorView({ workspaces, sharedWorkspaces, activeWsId }) {
    const hasWorkspaces = workspaces.length > 0 || sharedWorkspaces.length > 0;
    const activeData = workspaces.find(w => w.id === activeWsId) || sharedWorkspaces.find(w => w.id === activeWsId);

    return {
        hasWorkspaces,
        projectButtonHtml: hasWorkspaces ? (activeData ? `${activeData.name} ▾` : null) : 'Ruang Kosong ▾',
        ownedProjectsHtml: workspaces.map((w, i) => `<div class="proj-item ${w.id === activeWsId ? 'active' : ''}" data-workspace-id="${w.id}" data-workspace-index="${i}" data-workspace-owner="true" draggable="true"><div><span class="proj-drag-handle">⠿</span> ${w.name}</div>${w.id === activeWsId ? '<span>✓</span>' : ''}</div>`).join(''),
        sharedHeaderDisplay: sharedWorkspaces.length > 0 ? 'block' : 'none',
        sharedProjectsHtml: sharedWorkspaces.map(w => `<div class="proj-item ${w.id === activeWsId ? 'active' : ''}" data-workspace-id="${w.id}" data-workspace-owner="false"><div>${w.name}</div><div style="display:flex; gap:8px; align-items:center;">${w.id === activeWsId ? '<span>✓</span>' : ''}<span class="leave-proj-btn" data-leave-shared="${w.id}" title="Keluar dari project">Keluar</span></div></div>`).join('')
    };
}
