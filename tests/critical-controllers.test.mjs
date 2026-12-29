import assert from 'node:assert/strict';
import test from 'node:test';
import { createBoardSync } from '../src/features/board/board-sync.js';
import { createCardTransferController } from '../src/features/board/card-transfer-controller.js';
import { createSyncAuditController } from '../src/features/sync-audit/sync-audit-controller.js';

class FakeElement {
    constructor(value = '') {
        this.value = value;
        this.disabled = false;
        this.textContent = '';
        this.innerHTML = '';
        const classes = new Set();
        this.classList = {
            add: value => classes.add(value),
            contains: value => classes.has(value),
            remove: value => classes.delete(value)
        };
    }

    replaceChildren() {
        this.children = [];
    }
}

function fakeDocument(ids) {
    const elements = new Map(ids.map(id => [id, new FakeElement()]));
    return { getElementById: id => elements.get(id) };
}

test('board sync coalesces changes and writes the captured workspace snapshot', async () => {
    let activeWsId = 'source';
    let boardData = { cards: [{ id: 'first' }] };
    let timerId = 0;
    const timers = new Map();
    const updates = [];
    const clearedTimers = [];
    const boardSync = createBoardSync({
        db: {},
        ref: (_db, path) => path,
        update: async (path, data) => updates.push({ path, data }),
        getActiveWsId: () => activeWsId,
        getBoardData: () => boardData,
        onSyncError: error => { throw error; },
        setTimer: callback => {
            const id = ++timerId;
            timers.set(id, callback);
            return id;
        },
        clearTimer: id => {
            if (id !== undefined) clearedTimers.push(id);
            timers.delete(id);
        }
    });

    boardSync.syncToFirebase();
    const firstTimer = timerId;
    boardData.cards.push({ id: 'second' });
    boardSync.syncToFirebase();
    const activeTimer = timerId;
    boardData.cards.push({ id: 'too-late' });
    activeWsId = 'destination';

    assert.deepEqual(clearedTimers, [firstTimer]);
    timers.get(activeTimer)();
    await boardSync.waitForPendingWrites();

    assert.equal(updates.length, 1);
    assert.equal(updates[0].path, 'content_board_data_source');
    assert.deepEqual(updates[0].data.cards.map(card => card.id), ['first', 'second']);
});

function createCardTransferFixture({ failWrite = false } = {}) {
    const documentRef = fakeDocument(['move-ws-select', 'move-ws-ov', 'move-ws-btn']);
    documentRef.getElementById('move-ws-select').value = 'destination';
    const cards = [{ id: 'card-1', bId: 'brand-1', status: 'review', title: 'Transfer me' }];
    const destination = {
        cards: [{ id: 'existing' }],
        columns: [{ id: 'published' }],
        brands: [{ id: 'brand-2' }],
        meta: { name: 'Destination' }
    };
    const writes = [];
    const messages = [];
    let syncCount = 0;
    let renderCount = 0;
    const controller = createCardTransferController({
        db: {},
        ref: (_db, path) => path,
        get: async path => {
            assert.equal(path, 'content_board_data_destination');
            return { val: () => structuredClone(destination) };
        },
        set: async (path, data) => {
            if (failWrite) throw new Error('destination write denied');
            writes.push({ path, data });
        },
        boardDataPath: id => id === 'default' ? 'content_board_data' : `content_board_data_${id}`,
        getWorkspaces: () => [{ id: 'source' }, { id: 'destination', name: 'Destination' }],
        getActiveWsId: () => 'source',
        getCards: () => cards,
        documentRef,
        syncToFirebase: () => syncCount++,
        renderBoard: () => renderCount++,
        showMsg: message => messages.push(message)
    });
    return { cards, controller, documentRef, messages, get renderCount() { return renderCount; }, get syncCount() { return syncCount; }, writes };
}

test('card transfer resets brand and status from the destination workspace', async () => {
    const fixture = createCardTransferFixture();
    fixture.controller.openMoveWsModal('card-1');
    await fixture.controller.moveCardToWs();

    assert.deepEqual(fixture.cards, []);
    assert.equal(fixture.writes[0].path, 'content_board_data_destination');
    assert.equal(fixture.writes[0].data.cards[0].id, 'card-1');
    assert.equal(fixture.writes[0].data.cards[0].bId, '');
    assert.equal(fixture.writes[0].data.cards[0].status, 'published');
    assert.equal(fixture.writes[0].data.meta.name, 'Destination');
    assert.equal(fixture.messages.at(-1), 'Berhasil dipindahkan!');
    assert.equal(fixture.documentRef.getElementById('move-ws-btn').disabled, false);
    assert.equal(fixture.syncCount, 1);
    assert.equal(fixture.renderCount, 1);
});

test('card transfer restores the source card when destination write fails', async () => {
    const fixture = createCardTransferFixture({ failWrite: true });
    const originalCard = structuredClone(fixture.cards[0]);
    fixture.controller.openMoveWsModal('card-1');
    await fixture.controller.moveCardToWs();

    assert.deepEqual(fixture.cards, [originalCard]);
    assert.equal(fixture.messages.at(-1), 'Gagal: destination write denied');
    assert.equal(fixture.documentRef.getElementById('move-ws-btn').disabled, false);
    assert.equal(fixture.syncCount, 2);
    assert.equal(fixture.renderCount, 1);
});

function createSyncAuditFixture({ failBoardWrite = false, failReviewWrite = false } = {}) {
    const documentRef = fakeDocument([
        'sync-audit-ov',
        'sync-audit-last-run',
        'sync-audit-list',
        'sync-audit-refresh-btn'
    ]);
    let activeWsId = 'workspace-1';
    let cards = [{ id: 'card-1', title: 'Orphan card', status: 'review' }];
    let view;
    const report = { findings: [{ id: 'finding-1' }] };
    const reviews = {};
    const boardWrites = [];
    const reviewWrites = [];
    const messages = [];
    const controller = createSyncAuditController({
        db: {},
        ref: (_db, path) => path,
        get: async path => {
            assert.equal(path, 'content_board_data_workspace-1/sync_audit');
            return { val: () => ({ report, reviews }) };
        },
        update: async (path, value) => {
            if (failReviewWrite) throw new Error('review write denied');
            reviewWrites.push({ path, value });
        },
        boardDataPath: id => id === 'default' ? 'content_board_data' : `content_board_data_${id}`,
        getIsOwner: () => true,
        getActiveWsId: () => activeWsId,
        getUser: () => ({ id: 'user-1' }),
        getCards: () => cards,
        setCards: value => { cards = value; },
        getMembers: () => ({}),
        boardSync: {
            cancelDebounce() {},
            hasWritesInFlight: () => false,
            async waitForPendingWrites() {},
            async queueBoardWrite(wsId) {
                boardWrites.push(wsId);
                if (failBoardWrite) throw new Error('board write denied');
            }
        },
        documentRef,
        showMsg: message => messages.push(message),
        renderAll() {},
        renderView: nextView => { view = nextView; }
    });
    return {
        boardWrites,
        controller,
        documentRef,
        get cards() { return cards; },
        get view() { return view; },
        messages,
        report,
        reviewWrites
    };
}

test('sync audit archives a card only after the board write succeeds', async () => {
    const fixture = createSyncAuditFixture();
    await fixture.controller.openSyncAudit();
    assert.equal(fixture.view.report, fixture.report);

    await fixture.view.runAction(
        fixture.report.findings[0],
        { id: 'card-1', title: 'Orphan card' },
        'archive'
    );

    assert.equal(fixture.cards[0].syncAuditArchived, true);
    assert.equal(fixture.cards[0].syncAuditArchiveFindingId, 'finding-1');
    assert.deepEqual(fixture.boardWrites, ['workspace-1']);
    assert.equal(fixture.reviewWrites[0].path, 'content_board_data_workspace-1/sync_audit/reviews/finding-1/card-1');
    assert.equal(fixture.reviewWrites[0].value.status, 'archived');
});

test('sync audit rolls back archive when board write fails', async () => {
    const fixture = createSyncAuditFixture({ failBoardWrite: true });
    const originalCard = structuredClone(fixture.cards[0]);
    await fixture.controller.openSyncAudit();

    const originalConsoleError = console.error;
    console.error = () => {};
    try {
        await fixture.view.runAction(
            fixture.report.findings[0],
            { id: 'card-1', title: 'Orphan card' },
            'archive'
        );
    } finally {
        console.error = originalConsoleError;
    }

    assert.deepEqual(fixture.cards, [originalCard]);
    assert.equal(fixture.reviewWrites.length, 0);
    assert.equal(fixture.messages.at(-1), 'Gagal menyimpan tindakan audit: board write denied');
});

test('sync audit keeps the board change when saving its review fails', async () => {
    const fixture = createSyncAuditFixture({ failReviewWrite: true });
    await fixture.controller.openSyncAudit();

    const originalConsoleError = console.error;
    console.error = () => {};
    try {
        await fixture.view.runAction(
            fixture.report.findings[0],
            { id: 'card-1', title: 'Orphan card' },
            'delete'
        );
    } finally {
        console.error = originalConsoleError;
    }

    assert.deepEqual(fixture.cards, []);
    assert.deepEqual(fixture.boardWrites, ['workspace-1']);
    assert.equal(fixture.messages.at(-1), 'Tindakan pada board berhasil, tetapi status tinjauan audit gagal disimpan: review write denied');
});
