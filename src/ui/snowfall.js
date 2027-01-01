const FLAKE_COUNT = 48;
const MAX_SNOW_HEIGHT_RATIO = 1.22;
const ACCUMULATION_DURATION_MS = 3 * 60 * 60 * 1000;
const MAX_SCATTERED_SNOW = 120;
const SCATTER_INTERVAL_MS = 75;
const CLEAR_ANIMATION_DURATION_MS = 700;

export function initializeSnowfall({ documentRef, windowRef }) {
    const app = documentRef.getElementById('main-app');
    if (!app || documentRef.getElementById('snowfall-canvas')) return () => {};
    if (windowRef.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

    const canvas = documentRef.createElement('canvas');
    canvas.id = 'snowfall-canvas';
    canvas.className = 'snowfall-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    app.append(canvas);

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is not available for the snowfall effect.');

    let width = 0;
    let height = 0;
    let snowDepth = 0;
    let startTime = null;
    let animationFrame = 0;
    let lastScatterTime = -SCATTER_INTERVAL_MS;
    let clearRequested = false;
    let clearStartedAt = null;
    let clearStartDepth = 0;
    const flakes = [];
    const scatteredSnow = [];

    function resizeCanvas() {
        const pixelRatio = Math.min(windowRef.devicePixelRatio || 1, 2);
        width = app.clientWidth;
        height = app.clientHeight;
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    }

    function createFlake(startAtRandomHeight = true) {
        return {
            x: Math.random() * width,
            y: startAtRandomHeight ? Math.random() * height : -4,
            radius: 1 + Math.random() * 2,
            speed: 0.45 + Math.random() * 1.1,
            drift: (Math.random() - 0.5) * 0.5,
            opacity: 0.45 + Math.random() * 0.45
        };
    }

    function drawSnowPile() {
        if (snowDepth <= 0) return;
        context.beginPath();
        context.moveTo(0, height);
        for (let x = 0; x <= width; x += 24) {
            const mound = 0.91 + 0.07 * Math.sin(x / 47) + 0.02 * Math.sin(x / 19);
            context.lineTo(x, height - snowDepth * mound);
        }
        context.lineTo(width, height);
        context.closePath();
        context.fillStyle = 'rgba(238, 246, 255, 0.9)';
        context.fill();
    }

    function getSnowSurfaceY(x) {
        const mound = 0.91 + 0.07 * Math.sin(x / 47) + 0.02 * Math.sin(x / 19);
        return height - snowDepth * mound;
    }

    function scatterSnow(event) {
        if (event.pointerType !== 'mouse' || snowDepth <= 0 || event.timeStamp - lastScatterTime < SCATTER_INTERVAL_MS) return;
        const bounds = app.getBoundingClientRect();
        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;
        if (x < 0 || x > width || y < getSnowSurfaceY(x)) return;

        lastScatterTime = event.timeStamp;
        const surfaceY = getSnowSurfaceY(x);
        for (let index = 0; index < 8 && scatteredSnow.length < MAX_SCATTERED_SNOW; index++) {
            scatteredSnow.push({
                x: x + (Math.random() - 0.5) * 18,
                y: surfaceY - Math.random() * 5,
                vx: (Math.random() - 0.5) * 5,
                vy: -1.5 - Math.random() * 3.5,
                radius: 1 + Math.random() * 2.5,
                opacity: 0.9,
                life: 0.7 + Math.random() * 0.5
            });
        }
    }

    function clearSnow() {
        if (snowDepth <= 0 && clearStartedAt === null) {
            startTime = null;
            return;
        }
        clearRequested = true;
    }

    function scatterPileForClearing() {
        scatteredSnow.length = 0;
        for (let index = 0; index < MAX_SCATTERED_SNOW; index++) {
            const x = Math.random() * width;
            scatteredSnow.push({
                x,
                y: getSnowSurfaceY(x) - Math.random() * 8,
                vx: (Math.random() - 0.5) * 12,
                vy: -2 - Math.random() * 6,
                radius: 1 + Math.random() * 2.5,
                opacity: 0.95,
                life: 0.7 + Math.random() * 0.6
            });
        }
    }

    function drawFrame(timestamp) {
        if (clearRequested) {
            clearRequested = false;
            clearStartedAt = timestamp;
            clearStartDepth = snowDepth;
            scatterPileForClearing();
            if (clearStartDepth <= 0) {
                clearStartedAt = null;
                startTime = timestamp;
            }
        }

        if (clearStartedAt !== null) {
            const clearProgress = Math.min(
                (timestamp - clearStartedAt) / CLEAR_ANIMATION_DURATION_MS,
                1
            );
            snowDepth = clearStartDepth * (1 - clearProgress);
            if (clearProgress >= 1) {
                snowDepth = 0;
                clearStartedAt = null;
                startTime = timestamp;
            }
        } else {
            if (startTime === null) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / ACCUMULATION_DURATION_MS, 1);
            snowDepth = height * MAX_SNOW_HEIGHT_RATIO * progress;
        }

        context.clearRect(0, 0, width, height);
        for (const flake of flakes) {
            flake.x += flake.drift;
            flake.y += flake.speed;
            if (flake.y > height) {
                flake.x = Math.random() * width;
                flake.y = -flake.radius;
            }
            if (flake.x < 0) flake.x = width;
            if (flake.x > width) flake.x = 0;

            context.beginPath();
            context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
            context.fillStyle = `rgba(255, 255, 255, ${flake.opacity})`;
            context.fill();
        }
        drawSnowPile();
        for (let index = scatteredSnow.length - 1; index >= 0; index--) {
            const particle = scatteredSnow[index];
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.vy += 0.12;
            particle.life -= 1 / 60;
            particle.opacity = Math.max(0, particle.life);
            if (particle.life <= 0) {
                scatteredSnow.splice(index, 1);
                continue;
            }
            context.beginPath();
            context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
            context.fillStyle = `rgba(255, 255, 255, ${particle.opacity})`;
            context.fill();
        }
        animationFrame = windowRef.requestAnimationFrame(drawFrame);
    }

    resizeCanvas();
    flakes.push(...Array.from({ length: FLAKE_COUNT }, () => createFlake()));
    windowRef.addEventListener('resize', resizeCanvas);
    app.addEventListener('pointermove', scatterSnow);
    animationFrame = windowRef.requestAnimationFrame(drawFrame);
    const cleanup = () => {
        windowRef.cancelAnimationFrame(animationFrame);
        windowRef.removeEventListener('resize', resizeCanvas);
        app.removeEventListener('pointermove', scatterSnow);
        canvas.remove();
    };
    cleanup.clearSnow = clearSnow;
    return cleanup;
}
