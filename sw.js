const CACHE_NAME = 'schedule-v2';
const ASSETS = ['./', './index.html', './manifest.json'];

// ── Icon generation via OffscreenCanvas ──
async function generateIcon(size) {
    const c = new OffscreenCanvas(size, size);
    const ctx = c.getContext('2d');
    const cx = size / 2, cy = size / 2, r = size * 0.4;

    // Background
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.47, 0, Math.PI * 2);
    ctx.fillStyle = '#4A90D9';
    ctx.fill();

    // White base ring
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.39, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();

    // Colored segments
    const colors = ['#FF6B6B','#4ECDC4','#45B7D1','#96CEB4','#FECA57','#A29BFE','#FD79A8','#00B894'];
    const seg = Math.PI * 2 / 8;
    colors.forEach((col, i) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, seg * i - Math.PI / 2, seg * (i + 1) - Math.PI / 2);
        ctx.arc(cx, cy, r * 0.67, seg * (i + 1) - Math.PI / 2, seg * i - Math.PI / 2, true);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
    });

    // Center white circle
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();

    // "24" text
    ctx.fillStyle = '#2d3436';
    ctx.font = `bold ${size * 0.19}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('24', cx, cy + size * 0.01);

    // Tick marks
    for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 1.03, cy + Math.sin(a) * r * 1.03);
        ctx.lineTo(cx + Math.cos(a) * r * 0.93, cy + Math.sin(a) * r * 0.93);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = size * 0.012;
        ctx.lineCap = 'round';
        ctx.stroke();
    }

    const blob = await c.convertToBlob({ type: 'image/png' });
    return new Response(blob, {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000' }
    });
}

// ── Install ──
self.addEventListener('install', e => {
    e.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(ASSETS))
            .then(() => self.skipWaiting())
    );
});

// ── Activate ──
self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

// ── Fetch ──
self.addEventListener('fetch', e => {
    const url = new URL(e.request.url);

    // Intercept icon requests → generate on the fly and cache
    const iconMatch = url.pathname.match(/icon-(\d+)\.png$/);
    if (iconMatch) {
        const size = parseInt(iconMatch[1]);
        e.respondWith(
            caches.match(e.request).then(cached => {
                if (cached) return cached;
                return generateIcon(size).then(resp => {
                    caches.open(CACHE_NAME).then(cache => cache.put(e.request, resp.clone()));
                    return resp;
                });
            })
        );
        return;
    }

    // Normal assets: cache-first
    e.respondWith(
        caches.match(e.request).then(cached => {
            if (cached) return cached;
            return fetch(e.request).then(resp => {
                if (resp.ok && e.request.method === 'GET') {
                    const clone = resp.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
                }
                return resp;
            });
        }).catch(() => caches.match('./index.html'))
    );
});
