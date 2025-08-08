/**
 * CF Clearance Monitor - Responsive Grid Component
 * Manages responsive grid layout and breakpoint handling
 */

import { CONFIG } from '../core/config.js';
import eventBus, { EVENTS } from '../core/eventBus.js';
import { debounce, getViewportSize } from '../utils/helpers.js';
import { $, addClass, removeClass, setStyle } from '../utils/dom.js';

export class ResponsiveGrid {
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? $(container) : container;
    
    if (!this.container) {
      throw new Error('ResponsiveGrid: Container element not found');
    }
    
    this.options = {
      columns: CONFIG.grid.columns,
      breakpoints: CONFIG.grid.breakpoints,
      gap: CONFIG.grid.gap,
      autoFit: true,
      minItemWidth: 300,
      maxItemWidth: null,
      maintainAspectRatio: false,
      animateChanges: true,
      ...options
    };
    
    this.currentBreakpoint = null;
    this.items = [];
    this.resizeObserver = null;
    this.isInitialized = false;
    
    this.init();
  }
  
  /**
   * Initialize the responsive grid
   */
  init() {
    if (this.isInitialized) return;
    
    this.setupContainer();
    this.detectBreakpoint();
    this.setupItems();
    this.bindEvents();
    this.updateLayout();
    
    this.isInitialized = true;
    eventBus.emit(EVENTS.COMPONENT_MOUNTED, { component: 'ResponsiveGrid', instance: this });
  }
  
  /**
   * Setup container element
   */
  setupContainer() {
    addClass(this.container, 'responsive-grid');
    
    // Set initial styles
    setStyle(this.container, {
      display: 'grid',
      gap: this.options.gap,
      width: '100%'
    });
    
    if (this.options.animateChanges) {
      addClass(this.container, 'transition-normal');
    }
  }
  
  /**
   * Setup grid items
   */
  setupItems() {
    this.items = Array.from(this.container.children).map((element, index) => ({
      element,
      index,
      span: parseInt(element.dataset.span) || 1,
      order: parseInt(element.dataset.order) || index,
      breakpointClasses: this.extractBreakpointClasses(element)
    }));
    
    // Sort items by order
    this.items.sort((a, b) => a.order - b.order);
  }
  
  /**
   * Extract breakpoint-specific classes from element
   * @param {Element} element - Grid item element
   * @returns {Object} Breakpoint classes
   */
  extractBreakpointClasses(element) {
    const classes = {};
    const classList = Array.from(element.classList);
    
    Object.keys(this.options.breakpoints).forEach(breakpoint => {
      classes[breakpoint] = classList.filter(cls => 
        cls.startsWith(`${breakpoint}\\:`) || cls.startsWith(`${breakpoint}:`)
      );
    });
    
    return classes;
  }
  
  /**
   * Bind event listeners
   */
  bindEvents() {
    // Debounced resize handler
    this.handleResize = debounce(() => {
      this.detectBreakpoint();
      this.updateLayout();
    }, 150);
    
    window.addEventListener('resize', this.handleResize);
    
    // Setup ResizeObserver for container size changes
    if (window.ResizeObserver) {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    }
    
    // Listen for theme changes that might affect layout
    eventBus.on(EVENTS.THEME_CHANGED, () => {
      setTimeout(() => this.updateLayout(), 100);
    });
  }
  
  /**
   * Detect current breakpoint
   */
  detectBreakpoint() {
    const viewport = getViewportSize();
    const breakpoints = Object.entries(this.options.breakpoints)
      .sort(([, a], [, b]) => b - a); // Sort descending
    
    let newBreakpoint = 'xs'; // Default to smallest
    
    for (const [name, width] of breakpoints) {
      if (viewport.width >= width) {
        newBreakpoint = name;
        break;
      }
    }
    
    if (newBreakpoint !== this.currentBreakpoint) {
      const oldBreakpoint = this.currentBreakpoint;
      this.currentBreakpoint = newBreakpoint;
      
      this.onBreakpointChange(oldBreakpoint, newBreakpoint);
    }
  }
  
  /**
   * Handle breakpoint change
   * @param {string} oldBreakpoint - Previous breakpoint
   * @param {string} newBreakpoint - New breakpoint
   */
  onBreakpointChange(oldBreakpoint, newBreakpoint) {
    // Update container classes
    if (oldBreakpoint) {
      removeClass(this.container, `breakpoint-${oldBreakpoint}`);
    }
    addClass(this.container, `breakpoint-${newBreakpoint}`);
    
    // Update item classes
    this.items.forEach(item => {
      // Remove old breakpoint classes
      if (oldBreakpoint && item.breakpointClasses[oldBreakpoint]) {
        removeClass(item.element, item.breakpointClasses[oldBreakpoint]);
      }
      
      // Add new breakpoint classes
      if (item.breakpointClasses[newBreakpoint]) {
        addClass(item.element, item.breakpointClasses[newBreakpoint]);
      }
    });
    
    eventBus.emit(EVENTS.UI_BREAKPOINT_CHANGED, {
      oldBreakpoint,
      newBreakpoint,
      viewport: getViewportSize()
    });
  }
  
  /**
   * Update grid layout
   */
  updateLayout() {
    const columns = this.calculateColumns();
    const gridTemplateColumns = this.buildGridTemplate(columns);
    
    setStyle(this.container, {
      gridTemplateColumns
    });
    
    // Update item positions if needed
    this.updateItemPositions();
    
    eventBus.emit(EVENTS.GRID_LAYOUT_UPDATED, {
      breakpoint: this.currentBreakpoint,
      columns,
      items: this.items.length
    });
  }
  
  /**
   * Calculate number of columns for current breakpoint
   * @returns {number} Number of columns
   */
  calculateColumns() {
    const breakpointColumns = this.options.columns[this.currentBreakpoint];
    
    if (breakpointColumns) {
      return breakpointColumns;
    }
    
    // Auto-calculate based on container width and item constraints
    if (this.options.autoFit) {
      const containerWidth = this.container.offsetWidth;
      const gap = parseInt(getComputedStyle(this.container).gap) || 20;
      const minWidth = this.options.minItemWidth;
      
      const availableWidth = containerWidth - gap;
      const maxColumns = Math.floor((availableWidth + gap) / (minWidth + gap));
      
      return Math.max(1, Math.min(maxColumns, this.items.length));
    }
    
    return 1; // Fallback
  }
  
  /**
   * Build CSS grid template columns string
   * @param {number} columns - Number of columns
   * @returns {string} Grid template columns value
   */
  buildGridTemplate(columns) {
    if (this.options.autoFit) {
      const minWidth = this.options.minItemWidth;
      const maxWidth = this.options.maxItemWidth || '1fr';
      return `repeat(auto-fit, minmax(${minWidth}px, ${maxWidth}))`;
    }
    
    return `repeat(${columns}, 1fr)`;
  }
  
  /**
   * Update item positions and spans
   */
  updateItemPositions() {
    this.items.forEach(item => {
      const span = this.getItemSpan(item);
      
      if (span > 1) {
        setStyle(item.element, {
          gridColumn: `span ${span}`
        });
      } else {
        setStyle(item.element, {
          gridColumn: 'auto'
        });
      }
    });
  }
  
  /**
   * Get item span for current breakpoint
   * @param {Object} item - Grid item
   * @returns {number} Item span
   */
  getItemSpan(item) {
    // Check for breakpoint-specific span
    const spanClass = item.breakpointClasses[this.currentBreakpoint]
      ?.find(cls => cls.includes('col-span-'));
    
    if (spanClass) {
      const match = spanClass.match(/col-span-(\d+)/);
      if (match) {
        return parseInt(match[1]);
      }
    }
    
    return item.span;
  }
  
  /**
   * Add item to grid
   * @param {Element} element - Element to add
   * @param {Object} options - Item options
   */
  addItem(element, options = {}) {
    const item = {
      element,
      index: this.items.length,
      span: options.span || 1,
      order: options.order || this.items.length,
      breakpointClasses: this.extractBreakpointClasses(element)
    };
    
    this.items.push(item);
    this.container.appendChild(element);
    
    // Re-sort items by order
    this.items.sort((a, b) => a.order - b.order);
    
    this.updateLayout();
    
    return item;
  }
  
  /**
   * Remove item from grid
   * @param {Element|number} elementOrIndex - Element or index to remove
   */
  removeItem(elementOrIndex) {
    let index;
    
    if (typeof elementOrIndex === 'number') {
      index = elementOrIndex;
    } else {
      index = this.items.findIndex(item => item.element === elementOrIndex);
    }
    
    if (index >= 0 && index < this.items.length) {
      const item = this.items[index];
      
      if (item.element.parentNode === this.container) {
        this.container.removeChild(item.element);
      }
      
      this.items.splice(index, 1);
      this.updateLayout();
      
      return item;
    }
    
    return null;
  }
  
  /**
   * Reorder items
   * @param {Array} newOrder - Array of item indices in new order
   */
  reorderItems(newOrder) {
    if (newOrder.length !== this.items.length) {
      throw new Error('New order array must have same length as items');
    }
    
    const reorderedItems = newOrder.map(index => this.items[index]);
    this.items = reorderedItems;
    
    // Update DOM order
    reorderedItems.forEach(item => {
      this.container.appendChild(item.element);
    });
    
    this.updateLayout();
  }
  
  /**
   * Get current grid state
   * @returns {Object} Grid state
   */
  getState() {
    return {
      breakpoint: this.currentBreakpoint,
      columns: this.calculateColumns(),
      items: this.items.length,
      containerSize: {
        width: this.container.offsetWidth,
        height: this.container.offsetHeight
      },
      viewport: getViewportSize()
    };
  }
  
  /**
   * Refresh grid layout
   */
  refresh() {
    this.detectBreakpoint();
    this.setupItems();
    this.updateLayout();
  }
  
  /**
   * Destroy grid instance
   */
  destroy() {
    // Remove event listeners
    window.removeEventListener('resize', this.handleResize);
    
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    
    // Remove classes and styles
    removeClass(this.container, ['responsive-grid', 'transition-normal', `breakpoint-${this.currentBreakpoint}`]);
    
    setStyle(this.container, {
      display: '',
      gap: '',
      gridTemplateColumns: ''
    });
    
    // Reset items
    this.items.forEach(item => {
      setStyle(item.element, {
        gridColumn: ''
      });
    });
    
    this.isInitialized = false;
    
    eventBus.emit(EVENTS.COMPONENT_UNMOUNTED, { component: 'ResponsiveGrid', instance: this });
  }
}

export default ResponsiveGrid;