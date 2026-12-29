export function createChecklistController({
    getCards,
    getSelectedCardId,
    syncToFirebase,
    renderBoard,
    documentRef,
    setTimer = setTimeout
}) {
    let draggedStepIdx = null;

    function getSelectedCard() {
        return getCards().find(card => card.id === getSelectedCardId());
    }

    function renderSteps(card) {
        documentRef.getElementById('dp-steps-list').innerHTML = (card.steps || []).map((step, index) => `<div class="step-item" draggable="true" ondragstart="dragStep(event, ${index})" ondragend="dragEndStep(event)" ondragover="allowDrop(event); dragOverStep(event);" ondragleave="dragLeaveStep(event)" ondrop="dropStep(event, ${index})"><span class="drag-handle">⠿</span><input type="checkbox" ${step.done ? 'checked' : ''} onchange="toggleStep(${index})"><input class="step-input" type="text" value="${step.text.replace(/"/g, '&quot;')}" onblur="updateStepText(${index}, this.value)" style="${step.done ? 'text-decoration:line-through;color:var(--text-light);' : ''}"><button class="step-del" onclick="delStep(${index})">×</button></div>`).join('');
    }

    function updateStepText(index, value) {
        const card = getSelectedCard();
        if (card && value.trim()) {
            card.steps[index].text = value.trim();
            syncToFirebase();
        } else if (card) {
            renderSteps(card);
        }
    }

    function toggleStep(index) {
        const card = getSelectedCard();
        card.steps[index].done = !card.steps[index].done;
        syncToFirebase();
        renderSteps(card);
        renderBoard();
    }

    function addStep() {
        const input = documentRef.getElementById('new-step-input');
        if (!input.value.trim()) return;
        const card = getSelectedCard();
        if (!card.steps) card.steps = [];
        card.steps.push({ text: input.value.trim(), done: false });
        input.value = '';
        syncToFirebase();
        renderSteps(card);
        renderBoard();
    }

    function deleteStep(index) {
        const card = getSelectedCard();
        card.steps.splice(index, 1);
        syncToFirebase();
        renderSteps(card);
        renderBoard();
    }

    function dragStep(event, index) {
        event.stopPropagation();
        draggedStepIdx = index;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(index));
        setTimer(() => { event.target.style.opacity = '0.4'; }, 0);
    }

    function dragEndStep(event) {
        event.target.style.opacity = '1';
        draggedStepIdx = null;
        documentRef.querySelectorAll('.step-item').forEach(element => { element.style.boxShadow = ''; });
    }

    function dragOverStep(event) {
        event.preventDefault();
        event.stopPropagation();
        if (draggedStepIdx === null) return;
        const element = event.target.closest('.step-item');
        if (!element) return;
        if (event.clientY - (element.getBoundingClientRect().y + element.getBoundingClientRect().height / 2) > 0) {
            element.style.boxShadow = '0 2px 0 var(--primary)';
        } else {
            element.style.boxShadow = '0 -2px 0 var(--primary)';
        }
    }

    function dragLeaveStep(event) {
        const element = event.target.closest('.step-item');
        if (element) element.style.boxShadow = '';
    }

    function dropStep(event, targetIndex) {
        event.preventDefault();
        event.stopPropagation();
        documentRef.querySelectorAll('.step-item').forEach(element => { element.style.boxShadow = ''; });
        if (draggedStepIdx === null || draggedStepIdx === targetIndex) return;
        const card = getSelectedCard();
        if (!card) return;
        const target = event.target.closest('.step-item');
        const dropBelow = event.clientY - (target.getBoundingClientRect().y + target.getBoundingClientRect().height / 2) > 0;
        const [step] = card.steps.splice(draggedStepIdx, 1);
        let newIndex = targetIndex;
        if (draggedStepIdx < targetIndex) newIndex--;
        if (dropBelow) newIndex++;
        card.steps.splice(newIndex, 0, step);
        draggedStepIdx = null;
        syncToFirebase();
        renderSteps(card);
    }

    return {
        addStep,
        delStep: deleteStep,
        dragEndStep,
        dragLeaveStep,
        dragOverStep,
        dragStep,
        dropStep,
        renderSteps,
        toggleStep,
        updateStepText
    };
}
