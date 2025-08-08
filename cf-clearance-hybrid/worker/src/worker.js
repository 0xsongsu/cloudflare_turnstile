const readline = require('readline');
const { connect } = require("puppeteer-real-browser");
const PagePool = require('./module/pagePool');

// Import original endpoints
const solveTurnstileMin = require('./endpoints/solveTurnstile.min');
const solveTurnstileMax = require('./endpoints/solveTurnstile.max');
const wafSession = require('./endpoints/wafSession');
const getSource = require('./endpoints/getSource');

// Import pooled version for better resource management
const solveTurnstilePooled = require('./endpoints/solveTurnstile.pooled');

// Worker configuration
const workerId = process.env.WORKER_ID || 'worker-1';
const browserLimit = parseInt(process.env.BROWSER_LIMIT) || 5;

// Global state
global.browserLength = 0;
global.browserLimit = browserLimit;
global.timeOut = 60000;
global.browser = null;
global.pagePool = null;
global.finished = false;

// Setup readline for IPC
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// Send message to parent process
function sendMessage(message) {
    process.stdout.write(JSON.stringify(message) + '\n');
}

// Log function
function log(level, message) {
    sendMessage({
        type: 'log',
        data: { level, message }
    });
}

// Initialize browser
async function initBrowser() {
    try {
        log('info', `Initializing browser for ${workerId}...`);
        
        const { browser } = await connect({
            headless: false,
            turnstile: true,
            connectOption: { 
                defaultViewport: {
                    width: 640,
                    height: 360
                }
            },
            disableXvfb: false,
            args: [
                '--window-size=640,360',
                '--window-position=0,0',
                '--disable-gpu',
                '--disable-dev-shm-usage',
                '--memory-pressure-off',
                '--max_old_space_size=256',
                '--disable-web-security',
                '--disable-features=IsolateOrigins,site-per-process',
                '--disable-blink-features=AutomationControlled'
            ]
        });
        
        global.browser = browser;
        
        // Initialize page pool
        global.pagePool = new PagePool(browser, browserLimit);
        log('info', `Page pool initialized with max ${browserLimit} pages`);
        
        browser.on('disconnected', async () => {
            if (global.finished) return;
            log('warn', 'Browser disconnected, reconnecting...');
            await new Promise(resolve => setTimeout(resolve, 3000));
            await initBrowser();
        });
        
        log('info', 'Browser initialized successfully');
        
    } catch (error) {
        log('error', `Failed to initialize browser: ${error.message}`);
        await new Promise(resolve => setTimeout(resolve, 3000));
        await initBrowser();
    }
}

// Process task
async function processTask(task) {
    const { mode, url, siteKey, proxy, timeout } = task;
    
    log('info', `Processing task with mode: ${mode}, url: ${url}, siteKey: ${siteKey}`);
    
    if (global.browserLength >= global.browserLimit) {
        throw new Error('Browser limit reached');
    }
    
    if (!global.browser) {
        throw new Error('Browser not initialized');
    }
    
    global.browserLength++;
    global.timeOut = timeout || 60000;
    
    try {
        let result;
        
        log('info', `Executing ${mode} mode for ${url}`);
        
        switch (mode) {
            case 'source':
                result = await getSource({ url, proxy });
                break;
            case 'turnstile-min':
                log('info', 'Using pooled solver for turnstile-min...');
                // Use pooled version if page pool is available
                if (global.pagePool) {
                    result = await solveTurnstilePooled({ url, proxy, siteKey, mode: 'min' });
                } else {
                    result = await solveTurnstileMin({ url, proxy, siteKey });
                }
                break;
            case 'turnstile-max':
                log('info', 'Using pooled solver for turnstile-max...');
                // Use pooled version if page pool is available
                if (global.pagePool) {
                    result = await solveTurnstilePooled({ url, proxy, siteKey, mode: 'max' });
                } else {
                    result = await solveTurnstileMax({ url, proxy, siteKey });
                }
                break;
            case 'waf-session':
                result = await wafSession({ url, proxy });
                break;
            default:
                throw new Error(`Unknown mode: ${mode}`);
        }
        
        log('info', `Task completed, result type: ${typeof result}`);
        return result;
        
    } finally {
        global.browserLength--;
    }
}

// Memory monitoring
setInterval(() => {
    const usage = process.memoryUsage();
    const heapUsedMB = usage.heapUsed / 1024 / 1024;
    
    sendMessage({
        type: 'memory',
        data: { usage: usage.heapUsed }
    });
    
    // Request restart if memory is too high
    if (heapUsedMB > 400) {
        log('warn', `Memory usage high: ${heapUsedMB.toFixed(2)}MB`);
        sendMessage({ type: 'restart_needed' });
    }
    
    // Report page pool stats
    if (global.pagePool) {
        const stats = global.pagePool.getStats();
        log('info', `Page pool stats: ${JSON.stringify(stats)}`);
    }
}, 10000);

// Health check
setInterval(() => {
    sendMessage({
        type: 'health',
        data: {
            workerId,
            browserLength: global.browserLength,
            browserLimit: global.browserLimit,
            hasBrowser: !!global.browser
        }
    });
}, 5000);

// Handle messages from parent
rl.on('line', async (line) => {
    try {
        const message = JSON.parse(line);
        
        switch (message.type) {
            case 'init':
                log('info', `Worker ${workerId} initializing...`);
                await initBrowser();
                break;
                
            case 'task':
                log('info', `Processing task ${message.id}`);
                try {
                    const startTime = Date.now();
                    const result = await processTask(message.data);
                    const duration = Date.now() - startTime;
                    
                    // Format result based on mode
                    let formattedResult;
                    if (message.data.mode === 'turnstile-min' || message.data.mode === 'turnstile-max') {
                        formattedResult = {
                            token: result,
                            websiteUrl: message.data.url,
                            timestamp: new Date().toISOString()
                        };
                    } else if (message.data.mode === 'waf-session') {
                        formattedResult = {
                            cf_clearance: result.cookies?.find(c => c.name === 'cf_clearance')?.value || '',
                            headers: result.headers,
                            cookies: result.cookies,
                            targetUrl: message.data.url,
                            timestamp: new Date().toISOString()
                        };
                    } else {
                        formattedResult = {
                            source: result,
                            timestamp: new Date().toISOString()
                        };
                    }
                    
                    sendMessage({
                        type: 'result',
                        id: message.id,
                        data: {
                            success: true,
                            data: formattedResult,
                            duration
                        }
                    });
                    
                    log('info', `Task ${message.id} completed in ${duration}ms`);
                    
                } catch (error) {
                    const errorMessage = error ? (error.message || error.toString()) : 'Unknown error';
                    const errorStack = error ? error.stack : 'No stack trace available';
                    
                    log('error', `Task ${message.id} failed: ${errorMessage}`);
                    log('error', `Stack trace: ${errorStack}`);
                    
                    sendMessage({
                        type: 'result',
                        id: message.id,
                        data: {
                            success: false,
                            error: errorMessage
                        }
                    });
                }
                break;
                
            case 'shutdown':
                log('info', 'Shutting down worker...');
                global.finished = true;
                if (global.pagePool) {
                    await global.pagePool.destroyAll();
                }
                if (global.browser) {
                    await global.browser.close();
                }
                process.exit(0);
                break;
        }
        
    } catch (error) {
        log('error', `Failed to process message: ${error.message}`);
    }
});

// Handle process termination
process.on('SIGINT', async () => {
    log('info', 'Received SIGINT, shutting down...');
    global.finished = true;
    if (global.pagePool) {
        await global.pagePool.destroyAll();
    }
    if (global.browser) {
        await global.browser.close();
    }
    process.exit(0);
});

process.on('SIGTERM', async () => {
    log('info', 'Received SIGTERM, shutting down...');
    global.finished = true;
    if (global.pagePool) {
        await global.pagePool.destroyAll();
    }
    if (global.browser) {
        await global.browser.close();
    }
    process.exit(0);
});

// Start worker
log('info', `Worker ${workerId} started with browser limit: ${browserLimit}`);