export function createCardComposerController({
    getColumns,
    getActiveWsId,
    getCards,
    documentRef,
    showMsg,
    syncToFirebase,
    renderBoard,
    now = Date.now,
    getToday = () => new Date().toISOString().split('T')[0]
}) {
    let cardType = 'Video';

    function openAdd(status) {
        documentRef.getElementById('add-ov').classList.add('show');
        selectType('Video');
        renderMStatus('Video', status || getColumns()[0].id);
        documentRef.getElementById('m-date').value = getToday();
        documentRef.getElementById('m-title').value = '';
        documentRef.getElementById('m-objective').value = 'Konten';
    }

    function closeAdd() {
        documentRef.getElementById('add-ov').classList.remove('show');
    }

    function selectType(type) {
        cardType = type;
        const buttonIds = { Video: 'v', Desain: 'd', Catatan: 'c', 'To-Do': 't' };
        documentRef.querySelectorAll('#add-ov .fi[id^="btn-"]').forEach(button => { button.style.background = 'transparent'; });
        documentRef.getElementById('btn-' + buttonIds[type]).style.background = 'var(--primary-light)';
        const isNoteOrTodo = type === 'Catatan' || type === 'To-Do';
        documentRef.getElementById('m-datetime-container').style.display = isNoteOrTodo ? 'none' : 'block';
        documentRef.getElementById('m-objective').parentElement.style.display = isNoteOrTodo ? 'none' : 'flex';
        renderMStatus(type, '');
    }

    function renderMStatus(type, currentStatus) {
        const status = documentRef.getElementById('m-status');
        if (status) {
            status.innerHTML = getColumns().map(column => `<option value="${column.id}">${column.lbl}</option>`).join('');
            if (currentStatus) status.value = currentStatus;
        }
    }

    function saveCard() {
        const title = documentRef.getElementById('m-title').value.trim();
        if (!title) return showMsg('Masukkan judul konten terlebih dahulu.');
        if (!getActiveWsId()) return showMsg('Pilih project sebelum membuat konten.');
        const isNoteOrTodo = cardType === 'Catatan' || cardType === 'To-Do';
        getCards().unshift({
            id: 'c' + now(),
            title,
            bId: documentRef.getElementById('m-brand').value,
            type: cardType,
            date: isNoteOrTodo ? '' : documentRef.getElementById('m-date').value,
            time: isNoteOrTodo ? '' : documentRef.getElementById('m-time').value,
            week: isNoteOrTodo ? '' : documentRef.getElementById('m-week').value,
            urgency: documentRef.getElementById('m-urgency').value,
            objective: isNoteOrTodo ? '' : documentRef.getElementById('m-objective').value,
            status: documentRef.getElementById('m-status').value,
            creator: documentRef.getElementById('m-creator').value,
            assignee: documentRef.getElementById('m-assignee').value,
            notes: '',
            images: [],
            steps: []
        });
        closeAdd();
        syncToFirebase();
        renderBoard();
    }

    return {
        closeAdd,
        openAdd,
        renderMStatus,
        saveCard,
        selType: selectType
    };
}
