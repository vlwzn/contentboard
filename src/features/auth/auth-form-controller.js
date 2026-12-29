export function createAuthFormController({
    auth,
    googleProvider,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    updateProfile,
    sendEmailVerification,
    sendPasswordResetEmail,
    signOut,
    documentRef,
    showMsg,
    setIsRegistering
}) {
    function toggleAuth(type) {
        documentRef.querySelectorAll('#form-login, #form-register, #form-reset').forEach(element => { element.style.display = 'none'; });
        if (type === 'reg') {
            documentRef.getElementById('form-register').style.display = 'block';
            documentRef.getElementById('auth-title').innerText = 'Buat Akun Baru';
        } else if (type === 'reset') {
            documentRef.getElementById('form-reset').style.display = 'block';
            documentRef.getElementById('auth-title').innerText = 'Atur Ulang Sandi';
        } else {
            documentRef.getElementById('form-login').style.display = 'block';
            documentRef.getElementById('auth-title').innerText = 'ContentBoard Pro';
        }
    }

    function loginGoogle() {
        signInWithPopup(auth, googleProvider).catch(error => showMsg('Gagal: ' + error.message));
    }

    function loginEmail() {
        const email = documentRef.getElementById('log-email').value.trim();
        const password = documentRef.getElementById('log-pass').value.trim();
        if (!email || !password) return showMsg('Isi email dan kata sandi.');
        const button = documentRef.querySelector('#form-login .btn-s');
        const originalText = button.innerText;
        button.innerText = 'Memuat...';
        button.disabled = true;
        signInWithEmailAndPassword(auth, email, password).catch(() => {
            button.innerText = originalText;
            button.disabled = false;
            showMsg('Gagal masuk. Periksa kembali data Anda.');
        });
    }

    async function registerEmail() {
        const name = documentRef.getElementById('reg-name').value.trim();
        const email = documentRef.getElementById('reg-email').value.trim();
        const password = documentRef.getElementById('reg-pass').value.trim();
        if (!name || !email || !password) return showMsg('Semua kolom wajib diisi.');
        if (password.length < 6) return showMsg('Sandi minimal 6 karakter.');
        const button = documentRef.querySelector('#form-register .btn-s');
        const originalText = button.innerText;
        button.innerText = 'Memuat...';
        button.disabled = true;
        setIsRegistering(true);
        try {
            const credential = await createUserWithEmailAndPassword(auth, email, password);
            await updateProfile(credential.user, { displayName: name });
            await sendEmailVerification(credential.user);
            await signOut(auth);
            setIsRegistering(false);
            showMsg('Sukses! Link verifikasi dikirim ke email Anda. Klik link tersebut sebelum login.', () => toggleAuth('log'));
        } catch (error) {
            setIsRegistering(false);
            button.innerText = originalText;
            button.disabled = false;
            showMsg(error.code === 'auth/email-already-in-use' ? 'Email sudah terdaftar.' : 'Gagal: ' + error.message);
        }
    }

    async function resetPassword() {
        const email = documentRef.getElementById('res-email').value.trim();
        if (!email) return showMsg('Masukkan email Anda.');
        const button = documentRef.querySelector('#form-reset .btn-s');
        const originalText = button.innerText;
        button.innerText = 'Memuat...';
        button.disabled = true;
        try {
            await sendPasswordResetEmail(auth, email);
            showMsg(`Link reset dikirim ke <b>${email}</b>.`, () => toggleAuth('log'));
        } catch (error) {
            showMsg('Gagal: ' + error.message);
        } finally {
            button.innerText = originalText;
            button.disabled = false;
        }
    }

    const authActions = {
        'show-reset': () => toggleAuth('reset'),
        'show-register': () => toggleAuth('reg'),
        'show-login': () => toggleAuth('log'),
        'login-email': loginEmail,
        'login-google': loginGoogle,
        'register-email': registerEmail,
        'reset-password': resetPassword
    };
    documentRef.querySelectorAll('[data-auth-action]').forEach(element => {
        const action = authActions[element.dataset.authAction];
        if (!action) throw new Error(`Unknown auth action: ${element.dataset.authAction}`);
        element.addEventListener('click', action);
    });
    documentRef.querySelectorAll('[data-auth-submit]').forEach(element => {
        const action = authActions[element.dataset.authSubmit];
        if (!action) throw new Error(`Unknown auth submit action: ${element.dataset.authSubmit}`);
        element.addEventListener('keypress', event => {
            if (event.key === 'Enter') action();
        });
    });

    return { loginEmail, loginGoogle, registerEmail, resetPassword, toggleAuth };
}
