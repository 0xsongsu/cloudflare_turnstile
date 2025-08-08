// 页面池管理器 - 实现页面缓存和复用
class PagePool {
    constructor(browser, maxPages = 5) {
        this.browser = browser;
        this.maxPages = maxPages;
        this.pages = [];
        this.usedPages = new Set();
        this.pageUsageCount = new Map();
        this.pageCreatedTime = new Map();
        this.maxRequestsPerPage = 100;  // 每个页面最多处理100个请求
        this.maxPageLifetime = 30 * 60 * 1000;  // 页面最长生命周期30分钟
    }

    async getPage() {
        // 清理过期或使用次数过多的页面
        await this.cleanupPages();

        // 查找可用的缓存页面
        for (let i = 0; i < this.pages.length; i++) {
            const page = this.pages[i];
            if (!this.usedPages.has(page)) {
                this.usedPages.add(page);
                const usageCount = (this.pageUsageCount.get(page) || 0) + 1;
                this.pageUsageCount.set(page, usageCount);
                
                // 清理页面状态
                await this.resetPage(page);
                return page;
            }
        }

        // 如果没有可用页面且未达到上限，创建新页面
        if (this.pages.length < this.maxPages) {
            const page = await this.createPage();
            this.pages.push(page);
            this.usedPages.add(page);
            this.pageUsageCount.set(page, 1);
            this.pageCreatedTime.set(page, Date.now());
            return page;
        }

        // 等待页面释放
        await new Promise(resolve => setTimeout(resolve, 100));
        return this.getPage();
    }

    async createPage() {
        const page = await this.browser.newPage();
        
        // 设置页面优化选项
        await page.setRequestInterception(true);
        
        // 拦截不必要的资源请求
        page.on('request', (request) => {
            const resourceType = request.resourceType();
            const blockResourceTypes = ['image', 'media', 'font', 'texttrack', 'object', 'beacon', 'csp_report', 'imageset'];
            
            if (blockResourceTypes.includes(resourceType)) {
                request.abort();
            } else {
                request.continue();
            }
        });

        // 设置页面超时
        page.setDefaultTimeout(30000);
        page.setDefaultNavigationTimeout(30000);

        // 注入性能优化脚本
        await page.evaluateOnNewDocument(() => {
            // 禁用不必要的API
            Object.defineProperty(navigator, 'bluetooth', {
                value: undefined
            });
            Object.defineProperty(navigator, 'usb', {
                value: undefined
            });
            Object.defineProperty(navigator, 'midi', {
                value: undefined
            });
        });

        return page;
    }

    async releasePage(page) {
        this.usedPages.delete(page);
        
        // 检查页面是否需要销毁
        const usageCount = this.pageUsageCount.get(page) || 0;
        const createdTime = this.pageCreatedTime.get(page) || Date.now();
        const lifetime = Date.now() - createdTime;
        
        if (usageCount >= this.maxRequestsPerPage || lifetime >= this.maxPageLifetime) {
            await this.destroyPage(page);
        }
    }

    async resetPage(page) {
        try {
            // 清理cookies
            const cookies = await page.cookies();
            if (cookies.length > 0) {
                await page.deleteCookie(...cookies);
            }
            
            // 清理localStorage和sessionStorage
            await page.evaluate(() => {
                localStorage.clear();
                sessionStorage.clear();
            }).catch(() => {});
            
            // 导航到空白页释放资源
            await page.goto('about:blank', { waitUntil: 'domcontentloaded' }).catch(() => {});
            
        } catch (error) {
            console.error('Error resetting page:', error);
        }
    }

    async destroyPage(page) {
        try {
            const index = this.pages.indexOf(page);
            if (index > -1) {
                this.pages.splice(index, 1);
            }
            
            this.usedPages.delete(page);
            this.pageUsageCount.delete(page);
            this.pageCreatedTime.delete(page);
            
            await page.close().catch(() => {});
        } catch (error) {
            console.error('Error destroying page:', error);
        }
    }

    async cleanupPages() {
        const now = Date.now();
        const pagesToDestroy = [];
        
        for (const page of this.pages) {
            if (this.usedPages.has(page)) continue;
            
            const usageCount = this.pageUsageCount.get(page) || 0;
            const createdTime = this.pageCreatedTime.get(page) || now;
            const lifetime = now - createdTime;
            
            if (usageCount >= this.maxRequestsPerPage || lifetime >= this.maxPageLifetime) {
                pagesToDestroy.push(page);
            }
        }
        
        for (const page of pagesToDestroy) {
            await this.destroyPage(page);
        }
    }

    async destroyAll() {
        for (const page of this.pages) {
            await page.close().catch(() => {});
        }
        
        this.pages = [];
        this.usedPages.clear();
        this.pageUsageCount.clear();
        this.pageCreatedTime.clear();
    }

    getStats() {
        return {
            totalPages: this.pages.length,
            usedPages: this.usedPages.size,
            availablePages: this.pages.length - this.usedPages.size,
            pageUsage: Array.from(this.pageUsageCount.entries()).map(([page, count]) => ({
                pageIndex: this.pages.indexOf(page),
                usageCount: count,
                lifetime: Date.now() - (this.pageCreatedTime.get(page) || Date.now())
            }))
        };
    }
}

module.exports = PagePool;