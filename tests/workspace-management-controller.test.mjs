import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkspaceManagementController } from '../src/features/workspaces/workspace-management-controller.js';

class FakeElement {
    constructor(id = '', dataset = {}) {
        this.id = id;
        this.dataset = dataset;
        this.listeners = new Map();
        this.textContent = '';
        this.value = '';
        this.style = {};
        const classes = new Set();
        this.classList = {
            add: value => classes.add(value),
            contains: value => classes.has(value),
            remove: value => classes.delete(value)
        };
    }

    addEventListener(type, callback) {
        this.listeners.set(type, callback);
    }

    dispatch(type, event = {}) {
        this.listeners.get(type)?.(event);
    }
}

function createFixture() {
    const actions = Object.fromEntries(
        ['new', 'edit', 'delete', 'close', 'save'].map(action => [action, new FakeElement('', { workspaceAction: action })])
    );
    const elements = new Map([
        ['ws-title', new FakeElement('ws-title')],
        ['ws-name', new FakeElement('ws-name')],
        ['ws-del-btn', new FakeElement('ws-del-btn')],
        ['ws-ov', new FakeElement('ws-ov')]
    ]);
    let owner = true;
    let shownMessage = null;
    const controller = createWorkspaceManagementController({
        db: {},
        ref: (_db, path) => path,
        set() {},
        remove() {},
        getUser: () => ({ id: 'user-1' }),
        getWorkspaces: () => [{ id: 'workspace-1', name: 'Existing project' }],
        setWorkspaces() {},
        getActiveWsId: () => 'workspace-1',
        getIsOwner: () => owner,
        documentRef: {
            getElementById: id => elements.get(id),
            querySelectorAll: selector => selector === '[data-workspace-action]' ? Object.values(actions) : []
        },
        localStorageRef: { setItem() {} },
        showMsg: message => { shownMessage = message; },
        switchWorkspace() {}
    });
    return {
        actions,
        controller,
        elements,
        set owner(value) { owner = value; },
        get shownMessage() { return shownMessage; }
    };
}

test('workspace modal controls open, edit, close, and dismiss only on backdrop click', () => {
    const fixture = createFixture();
    const overlay = fixture.elements.get('ws-ov');

    fixture.actions.new.dispatch('click');
    assert.equal(fixture.elements.get('ws-title').textContent, 'Project Baru');
    assert.equal(fixture.elements.get('ws-name').value, '');
    assert.equal(fixture.elements.get('ws-del-btn').style.display, 'none');
    assert.equal(overlay.classList.contains('show'), true);

    fixture.actions.edit.dispatch('click');
    assert.equal(fixture.elements.get('ws-title').textContent, 'Edit Project');
    assert.equal(fixture.elements.get('ws-name').value, 'Existing project');
    assert.equal(fixture.elements.get('ws-del-btn').style.display, 'block');

    fixture.actions.close.dispatch('click');
    assert.equal(overlay.classList.contains('show'), false);

    fixture.actions.new.dispatch('click');
    overlay.dispatch('click', { target: {}, currentTarget: overlay });
    assert.equal(overlay.classList.contains('show'), true);
    overlay.dispatch('click', { target: overlay, currentTarget: overlay });
    assert.equal(overlay.classList.contains('show'), false);
});

test('non-owner cannot open project editing controls', () => {
    const fixture = createFixture();
    fixture.owner = false;

    fixture.actions.edit.dispatch('click');

    assert.equal(fixture.elements.get('ws-ov').classList.contains('show'), false);
    assert.equal(fixture.shownMessage, 'Hanya pemilik yang dapat mengubah nama/menghapus project.');
});
