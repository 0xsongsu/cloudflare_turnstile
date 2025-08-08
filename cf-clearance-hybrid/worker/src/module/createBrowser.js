const { connect } = require("puppeteer-real-browser")
async function createBrowser() {
    try {
        if (global.finished == true) return

        global.browser = null

        // console.log('Launching the browser...');

        const { browser } = await connect({
            headless: false,  // Production mode with visible browser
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
        })

        // console.log('Browser launched');

        global.browser = browser;

        browser.on('disconnected', async () => {
            if (global.finished == true) return
            console.log('Browser disconnected');
            await new Promise(resolve => setTimeout(resolve, 3000));
            await createBrowser();
        })

    } catch (e) {
        console.log(e.message);
        if (global.finished == true) return
        await new Promise(resolve => setTimeout(resolve, 3000));
        await createBrowser();
    }
}
createBrowser()