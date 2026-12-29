export function initializeMobileCardDrag({
    documentRef,
    navigatorRef,
    getCards,
    getDraggedCardId,
    setDraggedCardId,
    renderBoard,
    syncToFirebase,
    setTimer = setTimeout,
    clearTimer = clearTimeout
}) {
    let touchDragCard = null;
    let touchDragClone = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchDragTimer = null;
    let isLongPressed = false;

    documentRef.addEventListener('touchstart', event => {
        const card = event.target.closest('.card');
        if (!card) return;
        if (['INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'A'].includes(event.target.tagName)) return;

        touchDragCard = card;
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
        isLongPressed = false;

        touchDragTimer = setTimer(() => {
            isLongPressed = true;
            if (touchDragCard) {
                touchDragCard.style.transform = 'scale(1.03)';
                touchDragCard.style.transition = 'transform 0.2s';
                if (navigatorRef.vibrate) navigatorRef.vibrate(50);
            }
        }, 400);
    }, { passive: true });

    documentRef.addEventListener('touchmove', event => {
        if (!touchDragCard) return;
        const touch = event.touches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;

        if (!isLongPressed) {
            if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
                clearTimer(touchDragTimer);
                touchDragCard = null;
            }
            return;
        }

        event.preventDefault();

        if (!touchDragClone) {
            const dragAttr = touchDragCard.getAttribute('ondragstart');
            if (dragAttr) setDraggedCardId(dragAttr.match(/'([^']+)'/)[1]);

            touchDragCard.style.transform = '';
            touchDragCard.style.transition = '';

            touchDragClone = touchDragCard.cloneNode(true);
            touchDragClone.style.position = 'fixed';
            touchDragClone.style.zIndex = '9999';
            touchDragClone.style.opacity = '0.9';
            touchDragClone.style.pointerEvents = 'none';
            touchDragClone.style.width = touchDragCard.offsetWidth + 'px';
            touchDragClone.style.boxShadow = '0 15px 30px rgba(0,0,0,0.2)';
            documentRef.body.appendChild(touchDragClone);
            touchDragCard.style.opacity = '0.3';
        }

        if (touchDragClone) {
            touchDragClone.style.left = (touch.clientX - touchDragClone.offsetWidth / 2) + 'px';
            touchDragClone.style.top = (touch.clientY - touchDragClone.offsetHeight / 2) + 'px';

            documentRef.querySelectorAll('.col').forEach(column => { column.style.borderLeft = ''; });
            const dropTarget = documentRef.elementFromPoint(touch.clientX, touch.clientY);
            const column = dropTarget ? dropTarget.closest('.col') : null;
            if (column && !column.classList.contains('collapsed')) {
                column.style.borderLeft = '4px solid var(--primary)';
            }
        }
    }, { passive: false });

    documentRef.addEventListener('touchend', event => {
        clearTimer(touchDragTimer);

        if (touchDragCard && !touchDragClone && isLongPressed) {
            touchDragCard.style.transform = '';
            touchDragCard.style.transition = '';
        }

        if (touchDragClone) {
            const touch = event.changedTouches[0];
            touchDragClone.remove();
            touchDragClone = null;
            if (touchDragCard) touchDragCard.style.opacity = '1';

            const dropTarget = documentRef.elementFromPoint(touch.clientX, touch.clientY);
            const column = dropTarget ? dropTarget.closest('.col') : null;

            const draggedCardId = getDraggedCardId();
            if (column && draggedCardId) {
                const dropAttr = column.getAttribute('ondrop');
                if (dropAttr) {
                    const columnId = dropAttr.match(/'([^']+)'/)[1];
                    const cards = getCards();
                    const cardIndex = cards.findIndex(card => card.id === draggedCardId);
                    if (cardIndex > -1) {
                        const [card] = cards.splice(cardIndex, 1);
                        card.status = columnId;
                        cards.push(card);
                        documentRef.getElementById('sort-by').value = 'manual';
                        renderBoard();
                        syncToFirebase();
                    }
                }
            }
            documentRef.querySelectorAll('.col').forEach(element => { element.style.borderLeft = ''; });
            setDraggedCardId(null);
        }
        touchDragCard = null;
        isLongPressed = false;
    });
}
