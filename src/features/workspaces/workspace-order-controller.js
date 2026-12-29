export function createWorkspaceOrderController({
    db,
    ref,
    set,
    getUser,
    getWorkspaces
}) {
    let draggedWorkspaceIndex = null;

    function dragWs(event, index) {
        event.stopPropagation();
        draggedWorkspaceIndex = index;
        event.dataTransfer.setData('text/plain', String(index));
    }

    function dragOverWs(event) {
        event.preventDefault();
        const target = event.currentTarget;
        const rect = target.getBoundingClientRect();
        if (event.clientY < rect.y + rect.height / 2) {
            target.style.borderTop = '2px solid var(--primary)';
            target.style.borderBottom = '2px solid transparent';
        } else {
            target.style.borderBottom = '2px solid var(--primary)';
            target.style.borderTop = '2px solid transparent';
        }
    }

    function dragLeaveWs(event) {
        event.currentTarget.style.borderTop = '2px solid transparent';
        event.currentTarget.style.borderBottom = '2px solid transparent';
    }

    function dropWs(event, targetIndex) {
        event.preventDefault();
        event.stopPropagation();
        dragLeaveWs(event);
        if (draggedWorkspaceIndex === null || draggedWorkspaceIndex === targetIndex) return;

        const workspaces = getWorkspaces();
        const [workspace] = workspaces.splice(draggedWorkspaceIndex, 1);
        const rect = event.currentTarget.getBoundingClientRect();
        const dropBelow = event.clientY > rect.y + rect.height / 2;
        let insertIndex = targetIndex;
        if (draggedWorkspaceIndex < targetIndex && !dropBelow) insertIndex--;
        if (draggedWorkspaceIndex > targetIndex && dropBelow) insertIndex++;
        workspaces.splice(insertIndex, 0, workspace);
        set(ref(db, `users/${getUser().id}/workspaces`), workspaces);
        draggedWorkspaceIndex = null;
    }

    return { dragLeaveWs, dragOverWs, dragWs, dropWs };
}
