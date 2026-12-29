export function createAuthProfileController({
    auth,
    signOut,
    updateProfile,
    getUser,
    setPublicUser,
    documentRef,
    promptFn,
    showMsg,
    renderBoard,
    isTeamModalOpen,
    renderTeamList,
    reloadPage
}) {
    function updateMyAvatarUI() {
        const user = getUser();
        const avatar = documentRef.getElementById('user-avatar');
        if (user && user.photoURL) {
            avatar.innerHTML = `<img src="${user.photoURL}" style="width:100%; height:100%; border-radius:inherit; object-fit:cover;">`;
            avatar.querySelector('img').addEventListener('error', event => {
                event.currentTarget.replaceWith(documentRef.createTextNode(user.name.charAt(0).toUpperCase()));
            }, { once: true });
        } else {
            avatar.textContent = user ? user.name.charAt(0).toUpperCase() : 'A';
        }
    }

    function showLogoutMenu() {
        showMsg('Yakin ingin keluar?', () => signOut(auth).then(reloadPage));
    }

    async function changeUsername() {
        const user = getUser();
        const newName = promptFn('Nama panggilan baru:', user.name);
        if (!newName || newName.trim() === '' || newName === user.name) return;
        try {
            await updateProfile(auth.currentUser, { displayName: newName.trim() });
            user.name = newName.trim();
            setPublicUser({ name: user.name, email: user.email, photoURL: user.photoURL });
            updateMyAvatarUI();
            documentRef.getElementById('user-menu-name').textContent = user.name;
            showMsg('Nama berhasil diperbarui!');
        } catch (error) {
            showMsg('Gagal: ' + error.message);
        }
    }

    async function changeAvatar() {
        const user = getUser();
        const newPhoto = promptFn('Paste link foto profil baru Anda (URL gambar):\n\n(Biarkan kosong lalu klik OK jika ingin kembali ke inisial nama)', user.photoURL || '');
        if (newPhoto === null) return;
        try {
            const urlToSave = newPhoto.trim();
            await updateProfile(auth.currentUser, { photoURL: urlToSave });
            user.photoURL = urlToSave;
            setPublicUser({ name: user.name, email: user.email, photoURL: user.photoURL });
            updateMyAvatarUI();
            renderBoard();
            if (isTeamModalOpen()) renderTeamList();
            showMsg('Foto profil berhasil diperbarui!');
        } catch (error) {
            showMsg('Gagal: ' + error.message);
        }
    }

    return { changeAvatar, changeUsername, showLogoutMenu, updateMyAvatarUI };
}
