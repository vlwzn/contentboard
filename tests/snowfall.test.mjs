import assert from 'node:assert/strict';
import test from 'node:test';
import { initializeSnowfall } from '../src/ui/snowfall.js';

function createSnowfallFixture() {
    const calls = { arcs: [], lineTos: [] };
    const listeners = new Map();
    const frames = [];
    let frameId = 0;
    const context = {
        setTransform() {},
        clearRect() {},
        beginPath() {},
        moveTo() {},
        lineTo(x, y) { calls.lineTos.push([x, y]); },
        closePath() {},
        fill() {},
        arc(x, y) { calls.arcs.push([x, y]); }
    };
    const canvas = {
        setAttribute() {},
        getContext: () => context,
        remove() { this.removed = true; }
    };
    const app = {
        clientWidth: 1000,
        clientHeight: 1000,
        getBoundingClientRect: () => ({ left: 0, top: 0 }),
        addEventListener(type, callback) { listeners.set(type, callback); },
        removeEventListener(type, callback) {
            if (listeners.get(type) === callback) listeners.delete(type);
        },
        append() {}
    };
    const documentRef = {
        getElementById: id => id === 'main-app' ? app : null,
        createElement: () => canvas
    };
    const windowRef = {
        devicePixelRatio: 1,
        matchMedia: () => ({ matches: false }),
        addEventListener() {},
        removeEventListener() {},
        requestAnimationFrame(callback) {
            frames.push(callback);
            return ++frameId;
        },
        cancelAnimationFrame() {}
    };

    const cleanup = initializeSnowfall({ documentRef, windowRef });
    return {
        app,
        calls,
        canvas,
        clearSnow: cleanup.clearSnow,
        cleanup,
        frames,
        listeners,
    };
}

function drawNextFrame(fixture, timestamp) {
    const callback = fixture.frames.shift();
    assert.ok(callback, 'expected a scheduled animation frame');
    callback(timestamp);
}

test('snow pile grows to half at 90 minutes and fills the screen at 3 hours', () => {
    const fixture = createSnowfallFixture();
    drawNextFrame(fixture, 0);

    fixture.calls.lineTos.length = 0;
    drawNextFrame(fixture, 90 * 60 * 1000);
    const ninetyMinuteSurface = fixture.calls.lineTos.find(([x]) => x === 0)[1];
    assert.ok(Math.abs(ninetyMinuteSurface - 444.9) < 1);

    fixture.calls.lineTos.length = 0;
    drawNextFrame(fixture, 3 * 60 * 60 * 1000);
    const threeHourSurface = fixture.calls.lineTos.find(([x]) => x === 0)[1];
    assert.ok(threeHourSurface <= 0);
    fixture.cleanup();
});

test('refresh clearing animates the snow pile away and restarts accumulation', () => {
    const fixture = createSnowfallFixture();
    drawNextFrame(fixture, 0);
    drawNextFrame(fixture, 3 * 60 * 60 * 1000);
    fixture.calls.lineTos.length = 0;

    fixture.clearSnow();
    const arcsBeforeClear = fixture.calls.arcs.length;
    drawNextFrame(fixture, 3 * 60 * 60 * 1000 + 16);
    assert.equal(fixture.calls.arcs.length, arcsBeforeClear + 48 + 120);

    fixture.calls.lineTos.length = 0;
    drawNextFrame(fixture, 3 * 60 * 60 * 1000 + 366);
    const halfwaySurface = fixture.calls.lineTos.find(([x]) => x === 0)[1];
    assert.ok(Math.abs(halfwaySurface - 444.9) < 1);

    fixture.calls.lineTos.length = 0;
    drawNextFrame(fixture, 3 * 60 * 60 * 1000 + 716);
    assert.equal(fixture.calls.lineTos.length, 0);

    fixture.calls.lineTos.length = 0;
    drawNextFrame(fixture, 3 * 60 * 60 * 1000 + 732);
    const restartedSurface = fixture.calls.lineTos.find(([x]) => x === 0)[1];
    assert.ok(restartedSurface > 990);
    fixture.cleanup();
});

test('mouse pointer scatters snow only when it moves over the accumulated pile', () => {
    const fixture = createSnowfallFixture();
    drawNextFrame(fixture, 0);
    drawNextFrame(fixture, 60 * 60 * 1000);
    const baseFlakeCount = fixture.calls.arcs.length;
    const pointerMove = fixture.listeners.get('pointermove');

    pointerMove({ pointerType: 'touch', clientX: 500, clientY: 900, timeStamp: 1000 });
    pointerMove({ pointerType: 'mouse', clientX: 500, clientY: 100, timeStamp: 1100 });
    drawNextFrame(fixture, 60 * 60 * 1000 + 16);
    assert.equal(fixture.calls.arcs.length, baseFlakeCount + 48);

    pointerMove({ pointerType: 'mouse', clientX: 500, clientY: 900, timeStamp: 1200 });
    drawNextFrame(fixture, 60 * 60 * 1000 + 32);
    assert.ok(fixture.calls.arcs.length > baseFlakeCount + 48);

    fixture.cleanup();
    assert.equal(fixture.listeners.has('pointermove'), false);
    assert.equal(fixture.canvas.removed, true);
});
