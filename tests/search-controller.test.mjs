import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchController } from '../src/ui/search-controller.js';

class FakeElement {
    constructor() {
        this.listeners = new Map();
        this.attributes = new Map();
        this.value = '';
        this.tabIndex = 0;
        const classes = new Set();
        this.classList = {
            add: value => classes.add(value),
            contains: value => classes.has(value),
            remove: value => classes.delete(value),
            toggle: (value, force) => {
                if (force === undefined ? !classes.has(value) : force) classes.add(value);
                else classes.delete(value);
                return classes.has(value);
            }
        };
    }

    addEventListener(type, callback) {
        this.listeners.set(type, callback);
    }

    dispatch(type, event = {}) {
        this.listeners.get(type)?.(event);
    }

    setAttribute(name, value) {
        this.attributes.set(name, value);
    }

    contains(target) {
        return target === this || target === this.input || target === this.button;
    }

    focus() {
        this.focused = true;
    }
}

function createFixture() {
    const control = new FakeElement();
    const button = new FakeElement();
    const input = new FakeElement();
    control.input = input;
    control.button = button;
    const documentRef = {
        listeners: new Map(),
        addEventListener(type, callback) {
            this.listeners.set(type, callback);
        },
        getElementById(id) {
            return {
                'search-control': control,
                'search-toggle': button,
                'search-input': input
            }[id];
        },
        dispatch(type, event) {
            this.listeners.get(type)?.(event);
        }
    };
    let searchCount = 0;
    createSearchController({ documentRef, onSearch: () => { searchCount++; } });
    return { button, control, documentRef, input, get searchCount() { return searchCount; } };
}

test('search icon expands and collapses the input accessibly', () => {
    const fixture = createFixture();

    assert.equal(fixture.control.classList.contains('is-expanded'), false);
    assert.equal(fixture.input.attributes.get('aria-hidden'), 'true');

    fixture.button.dispatch('click');
    assert.equal(fixture.control.classList.contains('is-expanded'), true);
    assert.equal(fixture.button.attributes.get('aria-expanded'), 'true');
    assert.equal(fixture.input.attributes.get('aria-hidden'), 'false');
    assert.equal(fixture.input.focused, true);

    fixture.button.dispatch('click');
    assert.equal(fixture.control.classList.contains('is-expanded'), false);
    assert.equal(fixture.button.attributes.get('aria-expanded'), 'false');
});

test('slash and Ctrl/Cmd+K open search without stealing typing from editable fields', () => {
    const fixture = createFixture();
    const shortcutEvent = key => ({
        key,
        preventDefault() { this.prevented = true; }
    });
    const slashEvent = shortcutEvent('/');
    fixture.documentRef.dispatch('keydown', slashEvent);
    assert.equal(slashEvent.prevented, true);
    assert.equal(fixture.control.classList.contains('is-expanded'), true);

    fixture.input.dispatch('keydown', { key: 'Escape', preventDefault() {} });
    const typingTarget = { tagName: 'INPUT' };
    const ignoredShortcut = { ...shortcutEvent('/'), target: typingTarget };
    fixture.documentRef.dispatch('keydown', ignoredShortcut);
    assert.equal(ignoredShortcut.prevented, undefined);

    fixture.control.classList.remove('is-expanded');
    const commandEvent = { ...shortcutEvent('k'), metaKey: true };
    fixture.documentRef.dispatch('keydown', commandEvent);
    assert.equal(commandEvent.prevented, true);
    assert.equal(fixture.input.focused, true);
});

test('Escape clears the active search, refreshes results, and closes the input', () => {
    const fixture = createFixture();
    fixture.button.dispatch('click');
    fixture.input.value = 'draft';

    let prevented = false;
    fixture.input.dispatch('keydown', { key: 'Escape', preventDefault() { prevented = true; } });

    assert.equal(prevented, true);
    assert.equal(fixture.input.value, '');
    assert.equal(fixture.searchCount, 1);
    assert.equal(fixture.control.classList.contains('is-expanded'), false);
    assert.equal(fixture.button.focused, true);
});
