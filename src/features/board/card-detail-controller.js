export function linkifyText(text) {
    return text.replace(/(https?:\/\/[^\s]+)/g, url => `<a href="${url}" target="_blank" style="color:var(--primary);font-weight:600;">${url}</a>`);
}

export function createCardDetailController({
    getCards,
    setCards,
    getSelectedCardId,
    setSelectedCardId,
    documentRef,
    syncToFirebase,
    renderBoard,
    renderSelectedCard,
    showMsg
}) {
    function closeDP() {
        setSelectedCardId(null);
        documentRef.getElementById('dp').classList.remove('open');
        documentRef.getElementById('dp-ov').classList.remove('show');
    }

    function updateCardField(field, value) {
        const card = getCards().find(item => item.id === getSelectedCardId());
        if (card) {
            card[field] = value;
            syncToFirebase();
            renderBoard();
            if (field === 'assignee' || field === 'creator') {
                renderSelectedCard(getSelectedCardId());
            }
        }
    }

    function changeCardType(type) {
        const card = getCards().find(item => item.id === getSelectedCardId());
        if (card) {
            card.type = type;
            if (type === 'Catatan' || type === 'To-Do') {
                card.date = '';
                card.time = '';
                card.week = '';
                card.objective = '';
            }
            syncToFirebase();
            renderSelectedCard(getSelectedCardId());
        }
    }

    function deleteCurrentCard() {
        if (!getSelectedCardId()) return;
        showMsg('Hapus konten ini secara permanen?', () => {
            setCards(getCards().filter(card => card.id !== getSelectedCardId()));
            closeDP();
            syncToFirebase();
            renderBoard();
        });
    }

    function editNotes() {
        documentRef.getElementById('dp-notes-display').style.display = 'none';
        const notes = documentRef.getElementById('dp-notes');
        notes.style.display = 'block';
        notes.focus();
    }

    function saveNotes(value) {
        updateCardField('notes', value);
        const display = documentRef.getElementById('dp-notes-display');
        display.innerHTML = value ? linkifyText(value) : 'Klik tambah catatan...';
        display.style.display = 'block';
        documentRef.getElementById('dp-notes').style.display = 'none';
    }

    return {
        closeDP,
        delCurCard: deleteCurrentCard,
        dpChType: changeCardType,
        dps: updateCardField,
        editNotes,
        saveNotes
    };
}
