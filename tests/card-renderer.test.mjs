import assert from 'node:assert/strict';
import test from 'node:test';
import { renderCard } from '../src/features/board/card-renderer.js';

test('board card preview keeps the compact P-number week badge', () => {
    const markup = renderCard({
        id: 'card-1',
        title: 'Konten',
        type: 'Video',
        week: '1',
        status: 'editing',
        bId: 'brand-1'
    }, {
        brands: [{ id: 'brand-1', n: 'Brand' }],
        columns: [{ id: 'editing', lbl: 'Edit' }],
        wsMembers: {}
    });

    assert.match(markup, />P1<\/span>/);
    assert.doesNotMatch(markup, /Pekan 1 Januari 2027/);
});
