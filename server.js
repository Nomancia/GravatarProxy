const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { HttpsProxyAgent } = require('https-proxy-agent');

const app = express();
const PORT = process.env.PORT || 56321;

// ═══════════════════════════════════════
// Configurations
// ═══════════════════════════════════════
const GRAVATAR_TARGET = process.env.GRAVATAR_TARGET || 'https://secure.gravatar.com';
const PROXY_URL = process.env.PROXY_URL || '';
const CUSTOM_DOMAIN = process.env.CUSTOM_DOMAIN || 'g.moci.uk';
const START_YEAR = process.env.START_YEAR || '2024';
const ORG_NAME = process.env.ORG_NAME || 'Moci';

// ═══════════════════════════════════════
// Logging helper
// ═══════════════════════════════════════
function log(level, message) {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [${level}] ${message}`);
}

// ═══════════════════════════════════════
// Security & utility middleware
// ═══════════════════════════════════════
app.use(cors());

// Basic security headers
app.use((req, res, next) => {
    res.set({
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'X-XSS-Protection': '0',  // deprecated but safe to set to 0
        'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    next();
});

// ═══════════════════════════════════════
// Gravatar proxy
// ═══════════════════════════════════════
const proxyOptions = {
    target: GRAVATAR_TARGET,
    changeOrigin: true,
    pathRewrite: {
        // Express strips /avatar mount prefix; prepend it back for upstream
        '^/': '/avatar/',
    },
    onProxyReq(proxyReq, req, res) {
        // Strip headers that make Cloudflare treat the request as dynamic
        proxyReq.removeHeader('cookie');
        proxyReq.removeHeader('authorization');
        proxyReq.removeHeader('pragma');
        proxyReq.removeHeader('if-none-match');
        proxyReq.removeHeader('if-modified-since');
    },
    onProxyRes(proxyRes, req, res) {
        proxyRes.headers['cache-control'] = 'public, max-age=86400, s-maxage=86400';

        // Forward Cloudflare diagnostic headers for demo display
        const cfHeaders = ['cf-ray', 'cf-cache-status', 'cf-polished', 'server', 'via'];
        const exposed = [];
        cfHeaders.forEach(h => {
            const val = proxyRes.headers[h];
            if (val) {
                res.setHeader('x-' + h, Array.isArray(val) ? val[0] : val);
                exposed.push('x-' + h);
            }
        });
        if (exposed.length) {
            const existing = res.getHeader('access-control-expose-headers');
            res.setHeader('access-control-expose-headers',
                (existing ? existing + ', ' : '') + exposed.join(', '));
        }
    },
    onError(err, req, res) {
        log('ERROR', `Proxy error: ${err.message}`);
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Upstream unreachable');
    },
};

if (PROXY_URL) {
    proxyOptions.agent = new HttpsProxyAgent(PROXY_URL);
    log('INFO', `Proxy agent configured: ${PROXY_URL}`);
}

app.use('/avatar', createProxyMiddleware(proxyOptions));

// ═══════════════════════════════════════
// Static assets with cache
// ═══════════════════════════════════════
app.use(express.static(path.join(__dirname, 'public'), {
    index: false,
    maxAge: '1h',
    setHeaders(res, filePath) {
        if (filePath.endsWith('.css')) {
            res.setHeader('Cache-Control', 'public, max-age=3600');
        }
    },
}));

// ═══════════════════════════════════════
// Dynamic index.html (template rendering)
// ═══════════════════════════════════════
const templatePath = path.join(__dirname, 'public', 'index.html');
let templateCache = null;
let templateCacheTime = 0;
const TEMPLATE_CACHE_TTL = 5000; // 5 seconds

app.get('*', (req, res) => {
    const now = Date.now();

    const render = (data) => {
        const domain = CUSTOM_DOMAIN || req.get('host') || 'moci.uk';
        const protocol = req.headers['x-forwarded-proto'] || req.protocol;
        const fullDomain = `${protocol}://${domain}`;

        const currentYear = new Date().getFullYear();
        const copyrightYear = START_YEAR == currentYear
            ? `${currentYear}`
            : `${START_YEAR}-${currentYear}`;

        const html = data
            .replace(/__DOMAIN__/g, domain)
            .replace(/__FULL_DOMAIN__/g, fullDomain)
            .replace(/__COPYRIGHT_YEAR__/g, copyrightYear)
            .replace(/__ORG_NAME__/g, ORG_NAME);

        res.set('Cache-Control', 'no-cache');
        res.send(html);
    };

    // Use cached template if fresh
    if (templateCache && (now - templateCacheTime) < TEMPLATE_CACHE_TTL) {
        return render(templateCache);
    }

    fs.readFile(templatePath, 'utf8', (err, data) => {
        if (err) {
            log('ERROR', `Failed to read template: ${err.message}`);
            return res.status(500).send('Internal server error');
        }
        templateCache = data;
        templateCacheTime = now;
        render(data);
    });
});

// ═══════════════════════════════════════
// Start
// ═══════════════════════════════════════
app.listen(PORT, () => {
    log('INFO', `Gravatar Proxy running on http://localhost:${PORT}`);
    log('INFO', `Proxying: /avatar/* → ${GRAVATAR_TARGET}/avatar/*`);
    log('INFO', `Domain: ${CUSTOM_DOMAIN}`);
});
