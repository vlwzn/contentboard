import assert from 'node:assert/strict';
import test from 'node:test';
import { createMenuController } from '../src/ui/menu-controller.js';

class FakeElement {
    constructor(id = '', dataset = {}) {
        this.id = id;
        this.dataset = dataset;
        this.listeners = new Map();
        const classes = new Set();
        this.classList = {
            add: value => classes.add(value),
            contains: value => classes.has(value),
            remove: value => classes.delete(value),
            toggle: value => classes.has(value) ? classes.delete(value) : classes.add(value)
        };
    }

    addEventListener(type, callback) {
        this.listeners.set(type, callback);
    }

    dispatch(type, event = {}) {
        this.listeners.get(type)?.(event);
    }
}

class FakeDocument extends FakeElement {
    constructor() {
        super();
        this.userMenu = new FakeElement('user-menu');
        this.projectMenu = new FakeElement('proj-menu');
        this.filterPanel = new FakeElement('filter-panel');
        this.avatarToggle = new FakeElement('user-avatar', { menuToggle: 'user-menu' });
        this.projectToggle = new FakeElement('project-btn', { menuToggle: 'proj-menu' });
        this.filterToggle = new FakeElement('filter-btn', { menuToggle: 'filter-panel' });
        this.darkModeAction = new FakeElement('', { menuAction: 'toggleDarkMode' });
        this.shareAction = new FakeElement('', { menuAction: 'generateShareLink' });
        this.teamAction = new FakeElement('', { menuAction: 'openTeamModal' });
    }

    getElementById(id) {
        return {
            'user-menu': this.userMenu,
            'proj-menu': this.projectMenu,
            'filter-panel': this.filterPanel
        }[id] || null;
    }

    querySelectorAll(selector) {
        if (selector === '.custom-dropdown') return [this.userMenu, this.projectMenu];
        if (selector === '[data-menu-toggle]') return [this.avatarToggle, this.projectToggle, this.filterToggle];
        if (selector === '[data-menu-action]') return [this.darkModeAction, this.shareAction, this.teamAction];
        return [];
    }
}

test('menu toggles stay exclusive and outside click closes menus and filter', () => {
    const documentRef = new FakeDocument();
    let hiddenContextMenuCount = 0;
    const { toggleMenu } = createMenuController({
        documentRef,
        hideCtxMenu: () => hiddenContextMenuCount++,
        menuActions: { toggleDarkMode() {}, generateShareLink() {}, openTeamModal() {} }
    });
    let propagationStopped = false;

    documentRef.avatarToggle.dispatch('click', { stopPropagation: () => { propagationStopped = true; } });
    assert.equal(propagationStopped, true);
    assert.equal(documentRef.userMenu.classList.contains('show'), true);

    documentRef.projectToggle.dispatch('click', { stopPropagation() {} });
    assert.equal(documentRef.userMenu.classList.contains('show'), false);
    assert.equal(documentRef.projectMenu.classList.contains('show'), true);

    documentRef.filterToggle.dispatch('click', { stopPropagation() {} });
    assert.equal(documentRef.projectMenu.classList.contains('show'), false);
    assert.equal(documentRef.filterPanel.classList.contains('show'), true);

    let panelPropagationStopped = false;
    documentRef.filterPanel.dispatch('click', { stopPropagation: () => { panelPropagationStopped = true; } });
    assert.equal(panelPropagationStopped, true);

    toggleMenu('proj-menu', { stopPropagation() {} });
    assert.equal(documentRef.filterPanel.classList.contains('show'), false);
    assert.equal(documentRef.projectMenu.classList.contains('show'), true);

    documentRef.dispatch('click');
    assert.equal(documentRef.userMenu.classList.contains('show'), false);
    assert.equal(documentRef.projectMenu.classList.contains('show'), false);
    assert.equal(documentRef.filterPanel.classList.contains('show'), false);
    assert.equal(hiddenContextMenuCount, 1);
});

test('account menu actions invoke their registered handlers', () => {
    const documentRef = new FakeDocument();
    const actions = [];
    createMenuController({
        documentRef,
        hideCtxMenu() {},
        menuActions: {
            toggleDarkMode: () => actions.push('toggleDarkMode'),
            generateShareLink: () => actions.push('generateShareLink'),
            openTeamModal: () => actions.push('openTeamModal')
        }
    });

    documentRef.darkModeAction.dispatch('click');
    documentRef.shareAction.dispatch('click');
    documentRef.teamAction.dispatch('click');

    assert.deepEqual(actions, ['toggleDarkMode', 'generateShareLink', 'openTeamModal']);
});
