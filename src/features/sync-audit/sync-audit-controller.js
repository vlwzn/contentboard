export function createSyncAuditController({
    db,
    ref,
    get,
    update,
    boardDataPath,
    getIsOwner,
    getActiveWsId,
    getUser,
    getCards,
    setCards,
    getMembers,
    boardSync,
    documentRef,
    showMsg,
    renderAll,
    renderView
}) {
    let report = null;
    let reviews = {};
    let workspaceId = null;
    const actionsInFlight = new Set();

    function renderSyncAudit() {
        renderView({
            report,
            reviews,
            actionsInFlight,
            cards: getCards(),
            wsMembers: getMembers(),
            saveReview: saveSyncAuditReview,
            runAction: runSyncAuditAction,
            confirmDelete: confirmSyncAuditDelete,
            reopenFinding: reopenSyncAuditFinding
        });
    }

    async function openSyncAudit() {
        if (!getIsOwner() || !getActiveWsId()) return showMsg('Tinjauan audit hanya tersedia untuk pemilik project.');
        workspaceId = getActiveWsId();
        documentRef.getElementById('sync-audit-ov').classList.add('show');
        documentRef.getElementById('sync-audit-last-run').textContent = 'Memuat laporan...';
        documentRef.getElementById('sync-audit-list').replaceChildren();
        await refreshSyncAudit();
    }

    function closeSyncAudit() {
        documentRef.getElementById('sync-audit-ov').classList.remove('show');
        workspaceId = null;
    }

    async function refreshSyncAudit() {
        const wsId = workspaceId;
        if (!getIsOwner() || !wsId || getActiveWsId() !== wsId) {
            return showMsg('Pilih project milik Anda untuk memuat audit.');
        }
        const button = documentRef.getElementById('sync-audit-refresh-btn');
        button.disabled = true;
        try {
            const snapshot = await get(ref(db, `${boardDataPath(wsId)}/sync_audit`));
            if (getActiveWsId() !== wsId || workspaceId !== wsId) return;
            const auditData = snapshot.val() || {};
            report = auditData.report || null;
            reviews = auditData.reviews || {};
            renderSyncAudit();
        } catch (error) {
            console.error('Failed to load sync audit:', error);
            documentRef.getElementById('sync-audit-last-run').textContent = 'Gagal memuat laporan';
            documentRef.getElementById('sync-audit-list').textContent = error.message;
            showMsg('Gagal memuat audit: ' + error.message);
        } finally {
            button.disabled = false;
        }
    }

    async function reopenSyncAuditFinding(finding) {
        const candidates = Array.isArray(finding.cards) ? finding.cards : Object.values(finding.cards || {});
        if (!candidates.length) return saveSyncAuditReview(finding, '_finding', 'pending');
        for (const candidate of candidates) {
            if (['kept', 'archived', 'deleted', 'reviewed'].includes(reviews[finding.id]?.[candidate.id]?.status)) {
                await saveSyncAuditReview(finding, candidate.id, 'pending');
            }
        }
    }

    async function saveSyncAuditReview(finding, cardId, status) {
        const wsId = workspaceId;
        if (!getIsOwner() || !wsId || getActiveWsId() !== wsId) {
            return showMsg('Project berubah. Buka kembali tinjauan audit sebelum melanjutkan.');
        }
        const key = `${finding.id}:${cardId}`;
        if (actionsInFlight.has(key)) return;
        actionsInFlight.add(key);
        renderSyncAudit();
        try {
            const reviewPath = `${boardDataPath(wsId)}/sync_audit/reviews/${finding.id}/${cardId}`;
            await update(ref(db, reviewPath), { status, reviewedAt: new Date().toISOString(), reviewedBy: getUser().id });
            reviews[finding.id] ||= {};
            reviews[finding.id][cardId] = { status, reviewedAt: new Date().toISOString(), reviewedBy: getUser().id };
        } catch (error) {
            console.error('Failed to save sync audit review:', error);
            showMsg('Gagal menyimpan tinjauan: ' + error.message);
        } finally {
            actionsInFlight.delete(key);
            renderSyncAudit();
        }
    }

    function confirmSyncAuditDelete(finding, candidate) {
        const title = candidate.title || 'kartu ini';
        const safeTitle = title.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
        showMsg(`Hapus permanen <b>${safeTitle}</b> dari board? Tindakan ini tidak dapat dibatalkan.`, () => {
            runSyncAuditAction(finding, candidate, 'delete');
        });
    }

    async function runSyncAuditAction(finding, candidate, action) {
        const wsId = workspaceId;
        if (!getIsOwner() || !wsId || getActiveWsId() !== wsId) {
            return showMsg('Project berubah. Buka kembali tinjauan audit sebelum melanjutkan.');
        }
        const key = `${finding.id}:${candidate.id}`;
        if (actionsInFlight.has(key)) return;
        const cards = getCards();
        const cardIndex = cards.findIndex(card => card.id === candidate.id);
        if (cardIndex < 0) return showMsg('Kartu tidak lagi tersedia di board. Muat ulang laporannya.');
        const previousCard = cards[cardIndex];
        if (!['keep', 'archive', 'restore', 'delete'].includes(action)) return;
        actionsInFlight.add(key);
        renderSyncAudit();
        let boardWriteSucceeded = false;
        try {
            if (action === 'archive') {
                cards[cardIndex] = {
                    ...previousCard,
                    syncAuditArchived: true,
                    syncAuditArchiveFindingId: finding.id
                };
            }
            if (action === 'restore') {
                cards[cardIndex] = { ...previousCard, syncAuditArchived: false };
                delete cards[cardIndex].syncAuditArchiveFindingId;
            }
            if (action === 'delete') setCards(getCards().filter(card => card.id !== candidate.id));
            if (action !== 'keep') {
                renderAll();
                boardSync.cancelDebounce();
                if (boardSync.hasWritesInFlight()) await boardSync.waitForPendingWrites();
                await boardSync.queueBoardWrite(wsId);
                boardWriteSucceeded = true;
            }

            const status = action === 'archive' ? 'archived'
                : action === 'delete' ? 'deleted'
                : action === 'restore' ? 'restored'
                : 'kept';
            const reviewFindingId = ['restore', 'delete'].includes(action)
                ? previousCard.syncAuditArchiveFindingId || finding.id
                : finding.id;
            const reviewPath = `${boardDataPath(wsId)}/sync_audit/reviews/${reviewFindingId}/${candidate.id}`;
            await update(ref(db, reviewPath), { status, reviewedAt: new Date().toISOString(), reviewedBy: getUser().id });
            reviews[reviewFindingId] ||= {};
            reviews[reviewFindingId][candidate.id] = { status, reviewedAt: new Date().toISOString(), reviewedBy: getUser().id };
        } catch (error) {
            if (!boardWriteSucceeded) {
                const currentCards = getCards();
                if (action === 'archive' || action === 'restore') currentCards[cardIndex] = previousCard;
                if (action === 'delete' && !currentCards.some(card => card.id === candidate.id)) currentCards.splice(cardIndex, 0, previousCard);
                renderAll();
            }
            console.error('Failed to apply sync audit action:', error);
            showMsg(boardWriteSucceeded
                ? 'Tindakan pada board berhasil, tetapi status tinjauan audit gagal disimpan: ' + error.message
                : 'Gagal menyimpan tindakan audit: ' + error.message);
        } finally {
            actionsInFlight.delete(key);
            renderSyncAudit();
        }
    }

    return {
        closeSyncAudit,
        openSyncAudit,
        refreshSyncAudit
    };
}
