import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthFormController } from '../src/features/auth/auth-form-controller.js';

class FakeElement {
    constructor(id = '', dataset = {}) {
        this.id = id;
        this.dataset = dataset;
        this.listeners = new Map();
        this.style = {};
        this.value = '';
        this.innerText = '';
        this.disabled = false;
    }

    addEventListener(type, callback) {
        this.listeners.set(type, callback);
    }

    dispatch(type, event = {}) {
        this.listeners.get(type)?.(event);
    }
}

function createFixture() {
    const actions = [
        new FakeElement('', { authAction: 'login-email' }),
        new FakeElement('', { authAction: 'show-register' }),
        new FakeElement('', { authAction: 'show-reset' }),
        new FakeElement('', { authAction: 'show-login' }),
        new FakeElement('', { authSubmit: 'login-email' })
    ];
    const forms = ['form-login', 'form-register', 'form-reset'].map(id => new FakeElement(id));
    const elements = new Map([
        ...forms.map(form => [form.id, form]),
        ['auth-title', new FakeElement('auth-title')],
        ['log-email', new FakeElement('log-email')],
        ['log-pass', new FakeElement('log-pass')]
    ]);
    const loginButton = new FakeElement();
    let signInCount = 0;
    const controller = createAuthFormController({
        auth: {},
        googleProvider: {},
        signInWithPopup: async () => {},
        signInWithEmailAndPassword: async () => { signInCount += 1; },
        createUserWithEmailAndPassword: async () => {},
        updateProfile: async () => {},
        sendEmailVerification: async () => {},
        sendPasswordResetEmail: async () => {},
        signOut: async () => {},
        documentRef: {
            getElementById: id => elements.get(id),
            querySelectorAll: selector => {
                if (selector === '#form-login, #form-register, #form-reset') return forms;
                if (selector === '[data-auth-action]') return actions.filter(element => element.dataset.authAction);
                if (selector === '[data-auth-submit]') return actions.filter(element => element.dataset.authSubmit);
                return [];
            },
            querySelector: selector => selector === '#form-login .btn-s' ? loginButton : null
        },
        showMsg() {},
        setIsRegistering() {}
    });
    return { actions, controller, elements, getSignInCount: () => signInCount };
}

test('auth buttons and Enter submit use their registered actions', async () => {
    const fixture = createFixture();
    fixture.elements.get('log-email').value = 'user@example.com';
    fixture.elements.get('log-pass').value = 'password';

    fixture.actions[4].dispatch('keypress', { key: 'x' });
    assert.equal(fixture.getSignInCount(), 0);

    fixture.actions[4].dispatch('keypress', { key: 'Enter' });
    await Promise.resolve();
    assert.equal(fixture.getSignInCount(), 1);

    fixture.actions[0].dispatch('click');
    await Promise.resolve();
    assert.equal(fixture.getSignInCount(), 2);
});

test('auth navigation actions switch between register, reset, and login forms', () => {
    const fixture = createFixture();

    fixture.actions[1].dispatch('click');
    assert.equal(fixture.elements.get('form-register').style.display, 'block');
    assert.equal(fixture.elements.get('auth-title').innerText, 'Buat Akun Baru');

    fixture.actions[2].dispatch('click');
    assert.equal(fixture.elements.get('form-reset').style.display, 'block');
    assert.equal(fixture.elements.get('auth-title').innerText, 'Atur Ulang Sandi');

    fixture.actions[3].dispatch('click');
    assert.equal(fixture.elements.get('form-login').style.display, 'block');
    assert.equal(fixture.elements.get('auth-title').innerText, 'ContentBoard Pro');
});
