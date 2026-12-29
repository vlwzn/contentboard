const FLAKE_COUNT = 48;
const MAX_SNOW_HEIGHT_RATIO = 0.25;
const ACCUMULATION_DURATION_MS = 30 * 60 * 1000;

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
    const flakes = [];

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

    function drawFrame(timestamp) {
        if (startTime === null) startTime = timestamp;
        const progress = Math.min((timestamp - startTime) / ACCUMULATION_DURATION_MS, 1);
        snowDepth = height * MAX_SNOW_HEIGHT_RATIO * progress;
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
        animationFrame = windowRef.requestAnimationFrame(drawFrame);
    }

    resizeCanvas();
    flakes.push(...Array.from({ length: FLAKE_COUNT }, () => createFlake()));
    windowRef.addEventListener('resize', resizeCanvas);
    animationFrame = windowRef.requestAnimationFrame(drawFrame);
    return () => {
        windowRef.cancelAnimationFrame(animationFrame);
        windowRef.removeEventListener('resize', resizeCanvas);
        canvas.remove();
    };
}
