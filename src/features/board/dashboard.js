function dashboardEscape(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
}

export function renderDashboard({
    cards,
    brands,
    columns,
    wsMembers,
    workspaces,
    sharedWorkspaces,
    activeWsId,
    refreshFilterSelect
}) {
    const activeCards = cards.filter(card => !card.syncAuditArchived);
    const picFilter = document.getElementById('dashboard-pic-filter');
    const previousPic = picFilter.value || 'all';
    const picOptions = new Map();
    activeCards.forEach(card => {
        if (card.assignee && !picOptions.has(card.assignee)) {
            picOptions.set(card.assignee, wsMembers[card.assignee]?.name || card.assignee);
        }
    });
    picFilter.innerHTML = '<option value="all">Semua PIC</option>' + [...picOptions.entries()]
        .sort((a, b) => a[1].localeCompare(b[1], 'id'))
        .map(([id, name]) => `<option value="${dashboardEscape(id)}">${dashboardEscape(name)}</option>`)
        .join('');
    picFilter.value = picOptions.has(previousPic) ? previousPic : 'all';
    refreshFilterSelect(picFilter);

    const selectedPic = picFilter.value;
    const filteredCards = selectedPic === 'all'
        ? activeCards
        : activeCards.filter(card => card.assignee === selectedPic);
    const knownBrands = new Map(brands.map(brand => [brand.id, brand.n]));
    const brandCounts = new Map(brands.map(brand => [brand.id, 0]));
    const picCounts = new Map();
    const statusCounts = new Map();
    const knownStatuses = new Set(columns.map(column => column.id));

    filteredCards.forEach(card => {
        if (knownBrands.has(card.bId)) brandCounts.set(card.bId, (brandCounts.get(card.bId) || 0) + 1);
        if (card.assignee) picCounts.set(card.assignee, (picCounts.get(card.assignee) || 0) + 1);

        const statusId = card.status && knownStatuses.has(card.status) ? card.status : '';
        statusCounts.set(statusId, (statusCounts.get(statusId) || 0) + 1);
    });

    document.getElementById('dashboard-total-label').textContent = selectedPic === 'all' ? 'Total Konten Aktif' : 'Konten PIC Terpilih';
    document.getElementById('dashboard-total').textContent = filteredCards.length.toLocaleString('id-ID');
    document.getElementById('dashboard-brand-total').textContent = [...brandCounts.values()].filter(count => count > 0).length.toLocaleString('id-ID');
    document.getElementById('dashboard-pic-total').textContent = picCounts.size.toLocaleString('id-ID');

    const activeWorkspace = workspaces.find(workspace => workspace.id === activeWsId)
        || sharedWorkspaces.find(workspace => workspace.id === activeWsId);
    document.getElementById('dashboard-project-name').textContent = activeWorkspace?.name || 'Project Utama';

    const brandEntries = brands.map(brand => ({ label: brand.n || 'Tanpa nama', count: brandCounts.get(brand.id) || 0 }));

    const picEntries = [...picCounts.entries()].map(([id, count]) => ({
        label: wsMembers[id]?.name || id,
        count
    })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id'));

    const statusEntries = columns.map(column => ({
        label: column.lbl || 'Tanpa nama',
        count: statusCounts.get(column.id) || 0
    }));
    const unknownStatusCount = statusCounts.get('') || 0;
    if (unknownStatusCount || statusEntries.length === 0) statusEntries.push({ label: 'Tanpa status', count: unknownStatusCount });

    const renderBreakdown = (elementId, entries) => {
        const element = document.getElementById(elementId);
        if (!entries.length) {
            element.innerHTML = '<div class="dashboard-breakdown-empty">Belum ada data</div>';
            return;
        }
        const maxCount = Math.max(...entries.map(entry => entry.count), 1);
        element.innerHTML = entries.map(entry => `
            <div class="dashboard-breakdown-row">
                <span class="dashboard-breakdown-name" title="${dashboardEscape(entry.label)}">${dashboardEscape(entry.label)}</span>
                <span class="dashboard-breakdown-count">${entry.count.toLocaleString('id-ID')}</span>
                <div class="dashboard-bar-track" aria-hidden="true"><div class="dashboard-bar-fill" style="width:${Math.round(entry.count / maxCount * 100)}%"></div></div>
            </div>
        `).join('');
    };

    renderBreakdown('dashboard-brand-list', brandEntries);
    renderBreakdown('dashboard-pic-list', picEntries);
    renderBreakdown('dashboard-status-list', statusEntries);
}
