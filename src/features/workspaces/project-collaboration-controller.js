import { boardDataPath } from '../board/board-sync.js';

export function createProjectCollaborationController({
    db,
    ref,
    get,
    set,
    remove,
    update,
    getUser,
    getWorkspaces,
    getSharedWorkspaces,
    setSharedWorkspaces,
    getActiveWsId,
    setActiveWsId,
    getIsOwner,
    windowRef,
    navigatorRef,
    documentRef,
    showMsg,
    switchWorkspace,
    checkAndRenderWs,
    wait = duration => new Promise(resolve => setTimeout(resolve, duration))
}) {
    function leaveShared(id, event) {
        event.stopPropagation();
        showMsg('Hapus project ini dari daftar Anda?', () => {
            const user = getUser();
            const sharedWorkspaces = getSharedWorkspaces().filter(workspace => workspace.id !== id);
            setSharedWorkspaces(sharedWorkspaces);
            set(ref(db, `users/${user.id}/shared`), sharedWorkspaces);
            remove(ref(db, `board_members/${id}/${user.id}`));
            if (getActiveWsId() === id) {
                const workspaces = getWorkspaces();
                if (workspaces.length > 0) switchWorkspace(workspaces[0].id, true);
                else if (sharedWorkspaces.length > 0) switchWorkspace(sharedWorkspaces[0].id, false);
                else {
                    setActiveWsId(null);
                    checkAndRenderWs();
                }
            }
        });
    }

    function generateShareLink() {
        const activeWsId = getActiveWsId();
        if (!activeWsId) return;
        if (!getIsOwner()) return showMsg('Hanya pembuat project yang bisa mengundang orang lain.');
        update(ref(db, `board_members/${activeWsId}/${getUser().id}`), { role: 'owner' });
        const link = `${windowRef.location.origin}${windowRef.location.pathname}?join=${activeWsId}`;
        navigatorRef.clipboard.writeText(link).then(() => {
            showMsg(`<b>Link Undangan Disalin!</b><br><br>Kirim link ini ke tim Anda:<br><code style="background:var(--input-bg); padding:4px; border-radius:4px; display:block; margin-top:8px; word-break:break-all; font-size:11px;">${link}</code><br>Mereka wajib login/daftar terlebih dahulu sebelum bisa bergabung.`);
        });
    }

    async function joinProject(joinId) {
        const user = getUser();
        if (!user) return;
        try {
            try {
                await set(ref(db, `board_members/${joinId}/${user.id}`), { role: 'editor' });
            } catch (error) {}
            await wait(500);
            let projectName = 'Project Kolaborasi';
            try {
                const snapshot = await get(ref(db, `${boardDataPath(joinId)}/meta`));
                if (snapshot.exists() && snapshot.val() && snapshot.val().name) projectName = snapshot.val().name;
                else if (joinId === 'default') projectName = 'Project Utama';
            } catch (error) {
                if (joinId === 'default') projectName = 'Project Utama';
            }

            const sharedSnapshot = await get(ref(db, `users/${user.id}/shared`));
            let sharedWorkspaces = sharedSnapshot.val() ? Object.values(sharedSnapshot.val()) : [];
            sharedWorkspaces = sharedWorkspaces.filter(workspace => workspace.id !== joinId);
            const isPersonal = getWorkspaces().find(workspace => workspace.id === joinId);
            if (!isPersonal) {
                sharedWorkspaces.push({ id: joinId, name: projectName });
                await set(ref(db, `users/${user.id}/shared`), sharedWorkspaces);
                setSharedWorkspaces(sharedWorkspaces);
            }
            windowRef.history.replaceState({}, documentRef.title, windowRef.location.pathname);
            showMsg('Berhasil bergabung ke project tim!');
            switchWorkspace(joinId, false);
        } catch (error) {
            windowRef.history.replaceState({}, documentRef.title, windowRef.location.pathname);
            showMsg('Gagal bergabung: ' + error.message);
        }
    }

    return { generateShareLink, joinProject, leaveShared };
}
