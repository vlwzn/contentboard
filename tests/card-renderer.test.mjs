import assert from 'node:assert/strict';
import test from 'node:test';
import { renderCard } from '../src/features/board/card-renderer.js';

test('sheet week heading is shown on the board card and escaped as text', () => {
    const markup = renderCard({
        id: 'card-1',
        title: 'Konten',
        type: 'Video',
        week: '1',
        weekLabel: 'Pekan 1 Januari 2027 <test>',
        status: 'editing',
        bId: 'brand-1'
    }, {
        brands: [{ id: 'brand-1', n: 'Brand' }],
        columns: [{ id: 'editing', lbl: 'Edit' }],
        wsMembers: {}
    });

    assert.match(markup, /Pekan 1 Januari 2027 &lt;test&gt;/);
    assert.doesNotMatch(markup, /<test>/);
});
