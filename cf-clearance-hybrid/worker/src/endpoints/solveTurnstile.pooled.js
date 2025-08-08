// Pooled version of solveTurnstile for better resource management
async function solveTurnstilePooled({ url, proxy, siteKey, mode = 'min' }) {
  return new Promise(async (resolve, reject) => {
    if (!url) return reject("Missing url parameter");
    if (!siteKey && mode === 'min') return reject("Missing siteKey parameter");
    
    // Get page from pool instead of creating new context
    if (!global.pagePool) {
      return reject("Page pool not initialized");
    }
    
    let page = null;
    let isResolved = false;
    
    const timeout = setTimeout(async () => {
      if (!isResolved) {
        if (page) {
          await global.pagePool.releasePage(page);
        }
        reject("Timeout Error");
      }
    }, global.timeOut || 60000);
    
    try {
      // Get a page from the pool
      page = await global.pagePool.getPage();
      
      // Configure proxy if needed
      if (proxy) {
        await page.setExtraHTTPHeaders({
          'Proxy-Authorization': proxy.username && proxy.password ? 
            'Basic ' + Buffer.from(`${proxy.username}:${proxy.password}`).toString('base64') : undefined
        });
      }
      
      // Setup request interception for min mode
      if (mode === 'min') {
        await page.setRequestInterception(true);
        
        const requestHandler = async (request) => {
          if (
            [url, url + "/"].includes(request.url()) &&
            request.resourceType() === "document"
          ) {
            const path = require("path");
            const fs = require("fs");
            const fakePagePath = path.join(__dirname, "../data/fakePage.html");
            
            try {
              const fakePageContent = fs.readFileSync(fakePagePath, 'utf8');
              const modifiedContent = fakePageContent.replace(/<site-key>/g, siteKey);
              
              await request.respond({
                status: 200,
                contentType: "text/html",
                body: modifiedContent,
              });
            } catch (error) {
              await request.continue();
            }
          } else {
            await request.continue();
          }
        };
        
        page.on("request", requestHandler);
      }
      
      // Navigate to URL
      await page.goto(url, {
        waitUntil: mode === 'min' ? 'domcontentloaded' : 'networkidle2',
        timeout: 30000
      });
      
      // Wait for token
      if (mode === 'min') {
        await page.waitForSelector('[name="cf-response"]', {
          timeout: 60000,
        });
        
        const token = await page.evaluate(() => {
          try {
            return document.querySelector('[name="cf-response"]').value;
          } catch (e) {
            return null;
          }
        });
        
        isResolved = true;
        clearTimeout(timeout);
        
        // Release page back to pool
        await global.pagePool.releasePage(page);
        
        if (!token || token.length < 10) {
          return reject("Failed to get token");
        }
        return resolve(token);
        
      } else {
        // Max mode - look for real turnstile
        const turnstileElement = await page.$('[data-sitekey]');
        if (!turnstileElement) {
          isResolved = true;
          clearTimeout(timeout);
          await global.pagePool.releasePage(page);
          return reject("No Turnstile found on page");
        }
        
        // Wait for cf-turnstile-response
        await page.waitForSelector('[name="cf-turnstile-response"]', {
          timeout: 60000,
        });
        
        const token = await page.evaluate(() => {
          try {
            return document.querySelector('[name="cf-turnstile-response"]').value;
          } catch (e) {
            return null;
          }
        });
        
        isResolved = true;
        clearTimeout(timeout);
        
        // Release page back to pool
        await global.pagePool.releasePage(page);
        
        if (!token || token.length < 10) {
          return reject("Failed to get token");
        }
        return resolve(token);
      }
      
    } catch (error) {
      isResolved = true;
      clearTimeout(timeout);
      
      if (page) {
        await global.pagePool.releasePage(page);
      }
      
      reject(error.message);
    }
  });
}

module.exports = solveTurnstilePooled;