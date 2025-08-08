/**
 * CF Clearance Monitor - Main Application Entry Point
 * Initializes the modular monitoring application
 */

import { CONFIG } from './core/config.js';
import eventBus, { EVENTS } from './core/eventBus.js';
import { ResponsiveGrid } from './components/ResponsiveGrid.js';
import { themeManager } from './core/theme.js';
import { ThemeSwitcher } from './components/ThemeSwitcher.js';
import { ready } from './utils/dom.js';

/**
 * Main Monitor Application Class
 */
class MonitorApp {
  constructor() {
    this.isInitialized = false;
    this.components = new Map();
    this.updateInterval = null;
    this.websocket = null;
    
    // Bind methods
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    this.handleBeforeUnload = this.handleBeforeUnload.bind(this);
  }
  
  /**
   * Initialize the application
   */
  async init() {
    if (this.isInitialized) return;
    
    try {
      console.log('Initializing CF Clearance Monitor...');
      
      // Initialize core systems
      await this.initializeCore();
      
      // Initialize UI components
      await this.initializeComponents();
      
      // Start data monitoring
      await this.startMonitoring();
      
      // Bind global events
      this.bindGlobalEvents();
      
      this.isInitialized = true;
      
      console.log('CF Clearance Monitor initialized successfully');
      eventBus.emit(EVENTS.APP_INITIALIZED, { timestamp: Date.now() });
      
    } catch (error) {
      console.error('Failed to initialize CF Clearance Monitor:', error);
      eventBus.emit(EVENTS.ERROR_OCCURRED, { 
        type: 'initialization', 
        error: error.message 
      });
    }
  }
  
  /**
   * Initialize core systems
   */
  async initializeCore() {
    // Set up global error handling
    this.setupErrorHandling();
    
    // Initialize theme system
    await this.initializeTheme();
    
    // Set up performance monitoring
    this.setupPerformanceMonitoring();
  }
  
  /**
   * Initialize UI components
   */
  async initializeComponents() {
    // Initialize responsive grid for dashboard
    const dashboardContainer = document.querySelector('.dashboard');
    if (dashboardContainer) {
      const grid = new ResponsiveGrid(dashboardContainer, {
        columns: {
          xs: 1,
          sm: 2,
          md: 2,
          lg: 3,
          xl: 4,
          xxl: 4
        },
        minItemWidth: 280,
        gap: '1.25rem'
      });
      
      this.components.set('dashboardGrid', grid);
    }
    
    // Initialize other components as they are created
    // This is where we'll add ThemeManager, ChartManager, etc. in future tasks
  }
  
  /**
   * Start data monitoring
   */
  async startMonitoring() {
    // Initial data fetch
    await this.fetchMonitorData();
    
    // Set up periodic updates
    this.updateInterval = setInterval(() => {
      this.fetchMonitorData();
    }, CONFIG.intervals.dataRefresh);
    
    // Initialize WebSocket connection (placeholder for now)
    this.initializeWebSocket();
  }
  
  /**
   * Fetch monitor data from API
   */
  async fetchMonitorData() {
    try {
      // This maintains compatibility with existing functionality
      // while providing a foundation for modular refactoring
      
      if (typeof window.fetchMonitorData === 'function') {
        await window.fetchMonitorData();
      }
      
      eventBus.emit(EVENTS.DATA_REFRESH, { timestamp: Date.now() });
      
    } catch (error) {
      console.error('Failed to fetch monitor data:', error);
      eventBus.emit(EVENTS.DATA_ERROR, { error: error.message });
    }
  }
  
  /**
   * Initialize WebSocket connection (placeholder)
   */
  initializeWebSocket() {
    // Placeholder for WebSocket initialization
    // This will be implemented in future tasks
    console.log('WebSocket initialization placeholder');
  }
  
  /**
   * Initialize theme system
   */
  async initializeTheme() {
    try {
      // Initialize the theme manager
      await themeManager.init();
      
      // Create theme switcher component
      const headerControls = document.querySelector('.header-controls') || 
                           document.querySelector('.header') || 
                           document.querySelector('header') ||
                           document.body;
      
      if (headerControls) {
        const themeSwitcher = new ThemeSwitcher(headerControls);
        themeSwitcher.init();
        this.components.set('themeSwitcher', themeSwitcher);
      }
      
      console.log('Theme system initialized successfully');
    } catch (error) {
      console.error('Failed to initialize theme system:', error);
    }
  }
  
  /**
   * Set up global error handling
   */
  setupErrorHandling() {
    window.addEventListener('error', (event) => {
      console.error('Global error:', event.error);
      eventBus.emit(EVENTS.ERROR_OCCURRED, {
        type: 'javascript',
        error: event.error?.message || 'Unknown error',
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno
      });
    });
    
    window.addEventListener('unhandledrejection', (event) => {
      console.error('Unhandled promise rejection:', event.reason);
      eventBus.emit(EVENTS.ERROR_OCCURRED, {
        type: 'promise',
        error: event.reason?.message || 'Unhandled promise rejection'
      });
    });
  }
  
  /**
   * Set up performance monitoring
   */
  setupPerformanceMonitoring() {
    // Monitor memory usage
    if (performance.memory) {
      setInterval(() => {
        const memory = performance.memory;
        const usage = {
          used: memory.usedJSHeapSize,
          total: memory.totalJSHeapSize,
          limit: memory.jsHeapSizeLimit
        };
        
        eventBus.emit(EVENTS.PERFORMANCE_METRIC, {
          type: 'memory',
          data: usage
        });
        
        // Warn if memory usage is high
        const usagePercent = (usage.used / usage.limit) * 100;
        if (usagePercent > 80) {
          eventBus.emit(EVENTS.MEMORY_WARNING, { usage: usagePercent });
        }
      }, 30000); // Check every 30 seconds
    }
  }
  
  /**
   * Bind global event listeners
   */
  bindGlobalEvents() {
    // Handle page visibility changes
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    
    // Handle page unload
    window.addEventListener('beforeunload', this.handleBeforeUnload);
    
    // Handle window resize (delegated to components)
    window.addEventListener('resize', () => {
      eventBus.emit(EVENTS.WINDOW_RESIZED, {
        width: window.innerWidth,
        height: window.innerHeight
      });
    });
  }
  
  /**
   * Handle page visibility changes
   */
  handleVisibilityChange() {
    if (document.hidden) {
      this.pauseMonitoring();
    } else {
      this.resumeMonitoring();
    }
  }
  
  /**
   * Handle page unload
   */
  handleBeforeUnload() {
    this.cleanup();
  }
  
  /**
   * Pause monitoring when page is hidden
   */
  pauseMonitoring() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
    
    if (this.websocket) {
      // Close WebSocket connection
      // This will be implemented in future tasks
    }
    
    eventBus.emit(EVENTS.MONITORING_PAUSED);
  }
  
  /**
   * Resume monitoring when page becomes visible
   */
  resumeMonitoring() {
    if (!this.updateInterval) {
      this.updateInterval = setInterval(() => {
        this.fetchMonitorData();
      }, CONFIG.intervals.dataRefresh);
    }
    
    // Reconnect WebSocket if needed
    // This will be implemented in future tasks
    
    // Immediate data refresh
    this.fetchMonitorData();
    
    eventBus.emit(EVENTS.MONITORING_RESUMED);
  }
  
  /**
   * Get component instance
   * @param {string} name - Component name
   * @returns {*} Component instance
   */
  getComponent(name) {
    return this.components.get(name);
  }
  
  /**
   * Register component instance
   * @param {string} name - Component name
   * @param {*} instance - Component instance
   */
  registerComponent(name, instance) {
    this.components.set(name, instance);
  }
  
  /**
   * Unregister component instance
   * @param {string} name - Component name
   */
  unregisterComponent(name) {
    const component = this.components.get(name);
    if (component && typeof component.destroy === 'function') {
      component.destroy();
    }
    this.components.delete(name);
  }
  
  /**
   * Clean up resources
   */
  cleanup() {
    // Clear intervals
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
    
    // Close WebSocket
    if (this.websocket) {
      // This will be implemented in future tasks
    }
    
    // Destroy components
    this.components.forEach((component, name) => {
      if (typeof component.destroy === 'function') {
        component.destroy();
      }
    });
    this.components.clear();
    
    // Remove event listeners
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
    
    // Clear event bus
    eventBus.removeAllListeners();
    
    this.isInitialized = false;
  }
  
  /**
   * Restart the application
   */
  async restart() {
    this.cleanup();
    await this.init();
  }
}

// Create global app instance
const app = new MonitorApp();

// Initialize when DOM is ready
ready(() => {
  app.init();
});

// Export for global access
window.MonitorApp = app;

export default app;