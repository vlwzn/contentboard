export function createWorkspaceManagementController({
    db,
    ref,
    set,
    remove,
    getUser,
    getWorkspaces,
    setWorkspaces,
    getActiveWsId,
    getIsOwner,
    documentRef,
    localStorageRef,
    showMsg,
    switchWorkspace,
    now = Date.now
}) {
    let editingWorkspaceId = null;

    function openWsModal(isEdit = false) {
        const title = documentRef.getElementById('ws-title');
        const input = documentRef.getElementById('ws-name');
        const deleteButton = documentRef.getElementById('ws-del-btn');
        if (isEdit) {
            if (!getIsOwner()) return showMsg('Hanya pemilik yang dapat mengubah nama/menghapus project.');
            editingWorkspaceId = getActiveWsId();
            title.textContent = 'Edit Project';
            const workspace = getWorkspaces().find(item => item.id === getActiveWsId());
            input.value = workspace ? workspace.name : '';
            deleteButton.style.display = 'block';
        } else {
            editingWorkspaceId = null;
            title.textContent = 'Project Baru';
            input.value = '';
            deleteButton.style.display = 'none';
        }
        documentRef.getElementById('ws-ov').classList.add('show');
    }

    function closeWsModal() {
        documentRef.getElementById('ws-ov').classList.remove('show');
    }

    async function saveWs() {
        const name = documentRef.getElementById('ws-name').value.trim();
        const user = getUser();
        if (!name || !user) return;

        const button = documentRef.querySelector('#ws-ov .btn-s');
        const originalText = button.textContent;
        button.disabled = true;
        button.textContent = 'Menyimpan...';

        try {
            const workspaces = getWorkspaces();
            if (editingWorkspaceId) {
                const workspace = workspaces.find(item => item.id === editingWorkspaceId);
                if (!workspace) throw new Error('Project yang akan diubah tidak ditemukan.');
                const updatedWorkspaces = workspaces.map(item => item.id === editingWorkspaceId ? { ...item, name } : item);
                await set(ref(db, `content_board_data_${editingWorkspaceId}/meta/name`), name);
                await set(ref(db, `users/${user.id}/workspaces`), updatedWorkspaces);
                setWorkspaces(updatedWorkspaces);
                closeWsModal();
            } else {
                const customId = 'ws_' + now();
                const updatedWorkspaces = [...workspaces, { id: customId, name }];
                await set(ref(db, `board_members/${customId}/${user.id}`), { role: 'owner' });
                await set(ref(db, `content_board_data_${customId}/meta`), { name, owner: user.id });
                await set(ref(db, `users/${user.id}/workspaces`), updatedWorkspaces);
                setWorkspaces(updatedWorkspaces);
                closeWsModal();
                localStorageRef.setItem('cb_active_ws', customId);
                switchWorkspace(customId, true);
            }
        } catch (error) {
            console.error('Project save failed:', error);
            showMsg('Gagal menyimpan project: ' + error.message);
        } finally {
            button.disabled = false;
            button.textContent = originalText;
        }
    }

    function confirmDelWs() {
        showMsg('Hapus project ini beserta seluruh kontennya secara permanen?', () => {
            const activeWsId = getActiveWsId();
            const user = getUser();
            const workspaces = getWorkspaces().filter(workspace => workspace.id !== activeWsId);
            setWorkspaces(workspaces);
            set(ref(db, `users/${user.id}/workspaces`), workspaces);
            remove(ref(db, `content_board_data_${activeWsId}`));
            remove(ref(db, `board_members/${activeWsId}`));
            closeWsModal();
            if (workspaces.length > 0) switchWorkspace(workspaces[0].id, true);
        });
    }

    const workspaceActions = {
        new: () => openWsModal(false),
        edit: () => openWsModal(true),
        delete: confirmDelWs,
        close: closeWsModal,
        save: saveWs
    };
    documentRef.querySelectorAll('[data-workspace-action]').forEach(button => {
        const action = workspaceActions[button.dataset.workspaceAction];
        if (!action) throw new Error(`Unknown workspace action: ${button.dataset.workspaceAction}`);
        button.addEventListener('click', action);
    });
    const workspaceOverlay = documentRef.getElementById('ws-ov');
    workspaceOverlay.addEventListener('click', event => {
        if (event.target === workspaceOverlay) closeWsModal();
    });

    return { closeWsModal, confirmDelWs, openWsModal, saveWs };
}
