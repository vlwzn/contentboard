import assert from 'node:assert/strict';
import test from 'node:test';
import { initializeFilterSelects } from '../src/ui/filter-select.js';

class FakeElement {
    constructor(id = '', dataset = {}) {
        this.id = id;
        this.dataset = dataset;
        this.listeners = new Map();
        this.attributes = new Map();
        this.options = [];
        this.selectedIndex = 0;
        this.value = 'all';
        this.parentElement = { contains: target => target === this };
        this.children = [];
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

    setAttribute(name, value) {
        this.attributes.set(name, value);
    }

    getAttribute(name) {
        return this.attributes.get(name);
    }

    replaceChildren(...children) {
        this.children = children;
    }

    append(child) {
        this.children.push(child);
    }

    querySelector() {
        return null;
    }
}

class FakeDocument extends FakeElement {
    constructor() {
        super();
        this.elements = new Map();
        this.selects = ['sort-by', 'dashboard-pic-filter'].map(id => {
            const select = new FakeElement(id);
            this.elements.set(id, select);
            this.elements.set(`${id}-label`, new FakeElement(`${id}-label`));
            this.elements.set(`${id}-options`, new FakeElement(`${id}-options`));
            return select;
        });
        this.month = new FakeElement('filter-month');
        this.elements.set(this.month.id, this.month);
        this.elements.set('filter-panel', new FakeElement('filter-panel'));
        this.triggers = [
            new FakeElement('sort-by-trigger', { filterSelect: 'sort-by' }),
            new FakeElement('dashboard-pic-filter-trigger', { filterSelect: 'dashboard-pic-filter' })
        ];
        this.triggers.forEach(trigger => this.elements.set(trigger.id, trigger));
    }

    getElementById(id) {
        return this.elements.get(id) || null;
    }

    createElement() {
        return new FakeElement();
    }

    querySelectorAll(selector) {
        if (selector === '.filter-native-select') return this.selects;
        if (selector === '[data-filter-select]') return this.triggers;
        if (selector === '.filter-select-options.show') {
            return ['sort-by', 'dashboard-pic-filter']
                .map(id => this.getElementById(`${id}-options`))
                .filter(element => element.classList.contains('show'));
        }
        return [];
    }
}

test('filter triggers, select changes, and month changes use controller bindings', () => {
    const documentRef = new FakeDocument();
    const changedIds = [];
    initializeFilterSelects({
        documentRef,
        onChange: select => changedIds.push(select.id)
    });

    let propagationStopped = false;
    documentRef.triggers[0].dispatch('click', { stopPropagation: () => { propagationStopped = true; } });
    assert.equal(propagationStopped, true);
    assert.equal(documentRef.getElementById('sort-by-options').classList.contains('show'), true);
    assert.equal(documentRef.triggers[0].getAttribute('aria-expanded'), 'true');

    documentRef.selects[0].dispatch('change');
    documentRef.selects[1].dispatch('change');
    documentRef.month.dispatch('change');
    assert.deepEqual(changedIds, ['sort-by', 'dashboard-pic-filter', 'filter-month']);

    documentRef.triggers[0].dispatch('click', { stopPropagation() {} });
    assert.equal(documentRef.getElementById('sort-by-options').classList.contains('show'), false);
    assert.equal(documentRef.triggers[0].getAttribute('aria-expanded'), 'false');
});
