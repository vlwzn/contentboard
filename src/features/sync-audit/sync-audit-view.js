function findingCandidates(finding) {
    return Array.isArray(finding.cards) ? finding.cards : Object.values(finding.cards || {});
}

export function isSyncAuditFindingComplete(finding, reviews) {
    const candidates = findingCandidates(finding);
    if (!candidates.length) return reviews[finding.id]?._finding?.status === 'reviewed';
    const completedStatuses = ['kept', 'archived', 'deleted', 'reviewed'];
    return candidates.every(candidate =>
        completedStatuses.includes(reviews[finding.id]?.[candidate.id]?.status)
    );
}

function makeSyncAuditButton(label, danger, action, disabled = false) {
    const button = document.createElement('button');
    button.className = danger ? 'btn-c danger-action' : 'btn-c';
    button.textContent = label;
    button.disabled = disabled;
    button.addEventListener('click', action);
    return button;
}

function renderSyncAuditArchives(list, { cards, wsMembers, actionsInFlight, runAction, confirmDelete }) {
    const archivedCards = cards.filter(card => card.syncAuditArchived);
    if (archivedCards.length === 0) return;

    const section = document.createElement('section');
    section.className = 'sync-audit-item';
    const heading = document.createElement('h3');
    heading.textContent = 'Arsip sementara';
    section.append(heading);
    const description = document.createElement('p');
    description.textContent = 'Kartu yang diarsipkan tetap dapat dipulihkan di sini, meskipun sudah tidak muncul pada laporan audit berikutnya.';
    section.append(description);

    archivedCards.forEach(candidate => {
        const row = document.createElement('div');
        row.className = 'sync-audit-candidate';
        const info = document.createElement('div');
        info.className = 'sync-audit-candidate-info';
        const title = document.createElement('div');
        title.className = 'sync-audit-candidate-title';
        title.textContent = candidate.title || '(Tanpa judul)';
        info.append(title);
        const assigneeName = wsMembers[candidate.assignee]?.name || candidate.assignee || 'Belum ada PIC';
        const metadata = document.createElement('div');
        metadata.className = 'sync-audit-candidate-meta';
        metadata.textContent = [assigneeName, candidate.date, candidate.sheetKey].filter(Boolean).join(' · ');
        info.append(metadata);
        const status = document.createElement('div');
        status.className = 'sync-audit-status';
        status.textContent = 'Diarsipkan';
        info.append(status);
        row.append(info);

        const actions = document.createElement('div');
        actions.className = 'sync-audit-actions';
        const finding = { id: 'audit_archive' };
        const busy = actionsInFlight.has(`${finding.id}:${candidate.id}`);
        actions.append(makeSyncAuditButton('Pulihkan', false, () => runAction(finding, candidate, 'restore'), busy));
        actions.append(makeSyncAuditButton('Hapus permanen', true, () => confirmDelete(finding, candidate), busy));
        row.append(actions);
        section.append(row);
    });
    list.append(section);
}

export function renderSyncAuditView({
    report,
    reviews,
    actionsInFlight,
    cards,
    wsMembers,
    saveReview,
    runAction,
    confirmDelete,
    reopenFinding
}) {
    const lastRun = document.getElementById('sync-audit-last-run');
    const list = document.getElementById('sync-audit-list');
    const generatedAt = report?.generatedAt;
    lastRun.textContent = generatedAt
        ? `Laporan terakhir: ${new Date(generatedAt).toLocaleString('id-ID')}`
        : 'Belum ada laporan. Jalankan cbRunNightlyAudit dari Apps Script.';
    list.replaceChildren();

    const rawFindings = report?.findings;
    const findings = Array.isArray(rawFindings) ? rawFindings : Object.values(rawFindings || {});
    const pendingFindings = findings.filter(finding => !isSyncAuditFindingComplete(finding, reviews));
    const completedFindings = findings.filter(finding => isSyncAuditFindingComplete(finding, reviews));
    if (findings.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sync-audit-empty';
        empty.textContent = report ? 'Tidak ada temuan pada audit terakhir.' : 'Laporan belum tersedia. Pastikan Apps Script sudah dipasang, lalu jalankan audit pertama secara manual.';
        list.append(empty);
    } else if (pendingFindings.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sync-audit-empty';
        empty.textContent = 'Semua temuan sudah ditandai selesai. Riwayat tetap tersimpan di bawah.';
        list.append(empty);
    }
    lastRun.textContent += findings.length ? ` · ${pendingFindings.length} belum selesai` : '';

    const typeLabels = {
        duplicate_sheet_identity: 'Kartu ganda dari baris Sheet',
        missing_from_sheet: 'Kartu tidak cocok dengan Sheet',
        missing_on_board: 'Baris Sheet belum ada di board'
    };
    pendingFindings.forEach(finding => {
        const item = document.createElement('section');
        item.className = 'sync-audit-item';
        const heading = document.createElement('h3');
        heading.textContent = typeLabels[finding.type] || 'Temuan sinkronisasi';
        item.append(heading);
        const message = document.createElement('p');
        message.textContent = `${finding.message || 'Periksa data sebelum mengambil tindakan.'}${finding.presentInLatestAudit === false ? ' Temuan ini tidak muncul pada audit terbaru, tetapi tetap tersimpan sampai ditinjau.' : ''}`;
        item.append(message);
        if (finding.sheetName || finding.rowNumber || finding.title) {
            const source = document.createElement('p');
            source.textContent = [finding.sheetName, finding.rowNumber ? `baris ${finding.rowNumber}` : '', finding.title].filter(Boolean).join(' · ');
            item.append(source);
        }

        const candidates = findingCandidates(finding);
        if (candidates.length === 0) {
            const review = reviews[finding.id]?._finding;
            const actions = document.createElement('div');
            actions.className = 'sync-audit-actions';
            const status = document.createElement('div');
            status.className = 'sync-audit-status';
            status.textContent = review?.status === 'reviewed' ? 'Sudah ditinjau' : 'Belum ditinjau';
            item.append(status);
            actions.append(makeSyncAuditButton(
                review?.status === 'reviewed' ? 'Buka kembali' : 'Tandai ditinjau',
                false,
                () => saveReview(finding, '_finding', review?.status === 'reviewed' ? 'pending' : 'reviewed')
            ));
            item.append(actions);
        } else {
            candidates.forEach(candidate => {
                const row = document.createElement('div');
                row.className = 'sync-audit-candidate';
                const info = document.createElement('div');
                info.className = 'sync-audit-candidate-info';
                const title = document.createElement('div');
                title.className = 'sync-audit-candidate-title';
                title.textContent = candidate.title || '(Tanpa judul)';
                info.append(title);
                const assigneeName = wsMembers[candidate.assignee]?.name || candidate.assignee || 'Belum ada PIC';
                const metadata = document.createElement('div');
                metadata.className = 'sync-audit-candidate-meta';
                metadata.textContent = [assigneeName, candidate.date, candidate.sheetKey].filter(Boolean).join(' · ');
                info.append(metadata);

                const review = reviews[finding.id]?.[candidate.id];
                const liveCard = cards.find(card => card.id === candidate.id);
                const archived = liveCard ? !!liveCard.syncAuditArchived : !!candidate.syncAuditArchived;
                const status = document.createElement('div');
                status.className = 'sync-audit-status';
                status.textContent = review?.status === 'deleted' ? 'Dihapus permanen'
                    : archived ? 'Diarsipkan'
                    : review?.status === 'kept' ? 'Dipertahankan setelah ditinjau'
                    : review?.status === 'reviewed' ? 'Ditandai selesai'
                    : review?.status === 'restored' ? 'Dipulihkan'
                    : liveCard ? 'Belum ditinjau'
                    : 'Kartu sudah tidak ada di board';
                info.append(status);
                row.append(info);

                const actions = document.createElement('div');
                actions.className = 'sync-audit-actions';
                const actionKey = `${finding.id}:${candidate.id}`;
                const busy = actionsInFlight.has(actionKey);
                if (!['deleted', 'reviewed'].includes(review?.status)) {
                    if (archived) {
                        if (liveCard) actions.append(makeSyncAuditButton('Pulihkan', false, () => runAction(finding, candidate, 'restore'), busy));
                    } else if (liveCard) {
                        actions.append(makeSyncAuditButton('Pertahankan', false, () => runAction(finding, candidate, 'keep'), busy));
                        actions.append(makeSyncAuditButton('Arsipkan', false, () => runAction(finding, candidate, 'archive'), busy));
                    }
                    if (liveCard) actions.append(makeSyncAuditButton('Hapus permanen', true, () => confirmDelete(finding, candidate), busy));
                    else actions.append(makeSyncAuditButton('Tandai selesai', false, () => saveReview(finding, candidate.id, 'reviewed'), busy));
                }
                if (actions.childElementCount) row.append(actions);
                item.append(row);
            });
        }
        list.append(item);
    });

    if (completedFindings.length) {
        const history = document.createElement('details');
        history.className = 'sync-audit-item';
        const summary = document.createElement('summary');
        summary.textContent = `Selesai ditinjau (${completedFindings.length})`;
        history.append(summary);
        completedFindings.forEach(finding => {
            const row = document.createElement('div');
            row.className = 'sync-audit-candidate';
            const info = document.createElement('div');
            info.className = 'sync-audit-candidate-info';
            const title = document.createElement('div');
            title.className = 'sync-audit-candidate-title';
            title.textContent = typeLabels[finding.type] || 'Temuan sinkronisasi';
            info.append(title);
            const message = document.createElement('div');
            message.className = 'sync-audit-candidate-meta';
            message.textContent = finding.message || 'Selesai ditinjau.';
            info.append(message);
            row.append(info);
            row.append(makeSyncAuditButton('Buka kembali', false, () => reopenFinding(finding)));
            history.append(row);
        });
        list.append(history);
    }
    renderSyncAuditArchives(list, { cards, wsMembers, actionsInFlight, runAction, confirmDelete });
}
