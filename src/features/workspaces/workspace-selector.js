export function renderWorkspaceSelectorView({ workspaces, sharedWorkspaces, activeWsId }) {
    const hasWorkspaces = workspaces.length > 0 || sharedWorkspaces.length > 0;
    const activeData = workspaces.find(w => w.id === activeWsId) || sharedWorkspaces.find(w => w.id === activeWsId);

    return {
        hasWorkspaces,
        projectButtonHtml: hasWorkspaces ? (activeData ? `${activeData.name} ▾` : null) : 'Ruang Kosong ▾',
        ownedProjectsHtml: workspaces.map((w, i) => `<div class="proj-item ${w.id === activeWsId ? 'active' : ''}" draggable="true" ondragstart="dragWs(event, ${i})" ondragover="allowDrop(event); dragOverWs(event);" ondragleave="dragLeaveWs(event)" ondrop="dropWs(event, ${i})" onclick="switchWorkspace('${w.id}', true)"><div><span class="proj-drag-handle">⠿</span> ${w.name}</div>${w.id === activeWsId ? '<span>✓</span>' : ''}</div>`).join(''),
        sharedHeaderDisplay: sharedWorkspaces.length > 0 ? 'block' : 'none',
        sharedProjectsHtml: sharedWorkspaces.map(w => `<div class="proj-item ${w.id === activeWsId ? 'active' : ''}" onclick="switchWorkspace('${w.id}', false)"><div>${w.name}</div><div style="display:flex; gap:8px; align-items:center;">${w.id === activeWsId ? '<span>✓</span>' : ''}<span class="leave-proj-btn" title="Keluar dari project" onclick="leaveShared('${w.id}', event)">Keluar</span></div></div>`).join('')
    };
}
