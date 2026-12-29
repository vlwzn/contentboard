export function createBoardDragController({
    getCards,
    getColumns,
    documentRef,
    syncToFirebase,
    renderBoard,
    setTimer = setTimeout
}) {
    let draggedCardId = null;
    let draggedColId = null;

    function dragCard(event, id) {
        event.stopPropagation();
        draggedCardId = id;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(id));
        setTimer(() => { event.target.style.opacity = '0.5'; }, 0);
    }

    function dragEndCard(event) {
        event.target.style.opacity = '1';
        draggedCardId = null;
        documentRef.querySelectorAll('.card').forEach(card => { card.style.boxShadow = ''; });
    }

    function dragOverCard(event, id) {
        event.preventDefault();
        event.stopPropagation();
        if (!draggedCardId || draggedCardId === id) return;
        const target = event.currentTarget;
        if (event.clientY - (target.getBoundingClientRect().y + target.getBoundingClientRect().height / 2) > 0) {
            target.style.boxShadow = '0 4px 0 var(--primary)';
        } else {
            target.style.boxShadow = '0 -4px 0 var(--primary)';
        }
    }

    function dragLeaveCard(event) {
        if (event.currentTarget) event.currentTarget.style.boxShadow = '';
    }

    function dropOnCard(event, targetId) {
        event.preventDefault();
        event.stopPropagation();
        documentRef.querySelectorAll('.card').forEach(card => { card.style.boxShadow = ''; });
        if (!draggedCardId || draggedCardId === targetId) return;
        const cards = getCards();
        const cardIndex = cards.findIndex(card => card.id === draggedCardId);
        const targetIndex = cards.findIndex(card => card.id === targetId);
        if (cardIndex === -1 || targetIndex === -1) return;
        const dropBelow = event.clientY - (event.currentTarget.getBoundingClientRect().y + event.currentTarget.getBoundingClientRect().height / 2) > 0;
        const [card] = cards.splice(cardIndex, 1);
        card.status = cards[targetIndex].status;
        let newIndex = cards.findIndex(item => item.id === targetId);
        if (dropBelow) newIndex++;
        cards.splice(newIndex, 0, card);
        documentRef.getElementById('sort-by').value = 'manual';
        draggedCardId = null;
        renderBoard();
        syncToFirebase();
    }

    function dropCard(event, columnId) {
        event.preventDefault();
        event.stopPropagation();
        const id = event.dataTransfer.getData('text/plain') || draggedCardId;
        if (!id) return;
        const cards = getCards();
        const cardIndex = cards.findIndex(card => card.id === id);
        if (cardIndex > -1) {
            const [card] = cards.splice(cardIndex, 1);
            card.status = columnId;
            cards.push(card);
            documentRef.getElementById('sort-by').value = 'manual';
            renderBoard();
            syncToFirebase();
        }
        draggedCardId = null;
    }

    function dragCol(event, id) {
        event.stopPropagation();
        draggedColId = id;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', id);
        setTimer(() => {
            const column = event.target.closest('.col');
            if (column) column.style.opacity = '0.5';
        }, 0);
    }

    function dragEndCol(event) {
        const column = event.target.closest('.col');
        if (column) column.style.opacity = '1';
        draggedColId = null;
        documentRef.querySelectorAll('.col').forEach(element => { element.style.borderLeft = ''; });
    }

    function dragOverCol(event, id) {
        event.preventDefault();
        event.stopPropagation();
        if (!draggedColId || draggedColId === id) return;
        const target = event.currentTarget.closest('.col');
        if (target) target.style.borderLeft = '4px solid var(--primary)';
    }

    function dragLeaveCol(event) {
        const target = event.currentTarget.closest('.col');
        if (target) target.style.borderLeft = '';
    }

    function dropCol(event, targetId) {
        event.preventDefault();
        event.stopPropagation();
        documentRef.querySelectorAll('.col').forEach(column => { column.style.borderLeft = ''; });
        if (!draggedColId) {
            dropCard(event, targetId);
            return;
        }
        if (draggedColId === targetId) return;
        const columns = getColumns();
        const columnIndex = columns.findIndex(column => column.id === draggedColId);
        const targetIndex = columns.findIndex(column => column.id === targetId);
        if (columnIndex === -1 || targetIndex === -1) return;
        const [column] = columns.splice(columnIndex, 1);
        columns.splice(targetIndex, 0, column);
        draggedColId = null;
        syncToFirebase();
        renderBoard();
    }

    return {
        dragCard,
        dragCol,
        dragEndCard,
        dragEndCol,
        dragLeaveCard,
        dragLeaveCol,
        dragOverCard,
        dragOverCol,
        dropCard,
        dropCol,
        dropOnCard,
        getDraggedCardId: () => draggedCardId,
        setDraggedCardId: id => { draggedCardId = id; }
    };
}
