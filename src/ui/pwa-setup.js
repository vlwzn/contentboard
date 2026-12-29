export function setupPWA() {
    const iconUrl = new URL('./assets/contentboard-icon.png', window.location.href).href;

    let appleIcon = document.getElementById('pwa-apple-icon');
    if (!appleIcon) {
        appleIcon = document.createElement('link');
        appleIcon.rel = 'apple-touch-icon';
        appleIcon.id = 'pwa-apple-icon';
        document.head.appendChild(appleIcon);
    }
    appleIcon.href = iconUrl;

    const manifest = {
        name: 'ContentBoard Pro',
        short_name: 'CB Pro',
        start_url: window.location.pathname,
        display: 'standalone',
        background_color: '#f5f5f3',
        theme_color: '#666666',
        icons: [{ src: iconUrl, sizes: '512x512', type: 'image/png' }]
    };
    const manifestStr = JSON.stringify(manifest);

    let manifestLink = document.getElementById('pwa-manifest');
    if (!manifestLink) {
        manifestLink = document.createElement('link');
        manifestLink.rel = 'manifest';
        manifestLink.id = 'pwa-manifest';
        document.head.appendChild(manifestLink);
    }
    manifestLink.href = 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(manifestStr);
}
