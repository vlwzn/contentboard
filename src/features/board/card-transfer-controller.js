export function createCardTransferController({
    db,
    ref,
    get,
    set,
    boardDataPath,
    getWorkspaces,
    getActiveWsId,
    getCards,
    documentRef,
    syncToFirebase,
    renderBoard,
    showMsg
}) {
    let cardToMoveId = null;

    function openMoveWsModal(cardId) {
        cardToMoveId = cardId;
        const availableWorkspaces = getWorkspaces().filter(workspace => workspace.id !== getActiveWsId());
        if (availableWorkspaces.length === 0) return showMsg('Buat Project lain dulu untuk memindahkan.');
        documentRef.getElementById('move-ws-select').innerHTML = availableWorkspaces
            .map(workspace => `<option value="${workspace.id}">${workspace.name}</option>`)
            .join('');
        documentRef.getElementById('move-ws-ov').classList.add('show');
    }

    function closeMoveWsModal() {
        documentRef.getElementById('move-ws-ov').classList.remove('show');
        cardToMoveId = null;
    }

    async function moveCardToWs() {
        const targetWsId = documentRef.getElementById('move-ws-select').value;
        const cardIndex = getCards().findIndex(card => card.id === cardToMoveId);
        if (cardIndex === -1) return;
        const originalCard = getCards()[cardIndex];
        const cardToMove = JSON.parse(JSON.stringify(originalCard));
        const button = documentRef.getElementById('move-ws-btn');
        try {
            button.textContent = 'Memindahkan...';
            button.disabled = true;
            getCards().splice(cardIndex, 1);
            syncToFirebase();
            const destinationSnapshot = await get(ref(db, boardDataPath(targetWsId)));
            const destinationData = destinationSnapshot.val() || { cards: [], columns: [], brands: [] };
            if (!destinationData.cards) destinationData.cards = [];
            cardToMove.bId = '';
            cardToMove.status = destinationData.columns && destinationData.columns.length > 0
                ? destinationData.columns[0].id
                : 'review';
            destinationData.cards.unshift(cardToMove);
            await set(ref(db, boardDataPath(targetWsId)), destinationData);
            closeMoveWsModal();
            showMsg('Berhasil dipindahkan!');
            renderBoard();
        } catch (error) {
            getCards().splice(cardIndex, 0, originalCard);
            syncToFirebase();
            renderBoard();
            showMsg('Gagal: ' + error.message);
        } finally {
            button.textContent = 'Pindahkan';
            button.disabled = false;
        }
    }

    return { closeMoveWsModal, moveCardToWs, openMoveWsModal };
}
