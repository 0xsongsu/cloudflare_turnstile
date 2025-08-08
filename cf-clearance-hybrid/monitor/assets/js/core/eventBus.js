/**
 * CF Clearance Monitor - Event Bus Module
 * Centralized event management system for component communication
 */

class EventBus {
  constructor() {
    this.events = new Map();
    this.onceEvents = new Set();
    this.maxListeners = 50;
  }

  /**
   * Subscribe to an event
   * @param {string} event - Event name
   * @param {Function} callback - Event handler
   * @param {Object} options - Options (once, priority)
   * @returns {Function} Unsubscribe function
   */
  on(event, callback, options = {}) {
    if (typeof callback !== 'function') {
      throw new Error('Callback must be a function');
    }

    if (!this.events.has(event)) {
      this.events.set(event, []);
    }

    const listeners = this.events.get(event);
    
    // Check max listeners limit
    if (listeners.length >= this.maxListeners) {
      console.warn(`Maximum listeners (${this.maxListeners}) exceeded for event: ${event}`);
    }

    const listener = {
      callback,
      priority: options.priority || 0,
      once: options.once || false,
      id: Symbol('listener')
    };

    // Insert listener based on priority (higher priority first)
    const insertIndex = listeners.findIndex(l => l.priority < listener.priority);
    if (insertIndex === -1) {
      listeners.push(listener);
    } else {
      listeners.splice(insertIndex, 0, listener);
    }

    // Return unsubscribe function
    return () => this.off(event, listener.id);
  }

  /**
   * Subscribe to an event once
   * @param {string} event - Event name
   * @param {Function} callback - Event handler
   * @param {Object} options - Options
   * @returns {Function} Unsubscribe function
   */
  once(event, callback, options = {}) {
    return this.on(event, callback, { ...options, once: true });
  }

  /**
   * Unsubscribe from an event
   * @param {string} event - Event name
   * @param {Symbol|Function} listenerOrId - Listener function or ID
   */
  off(event, listenerOrId) {
    if (!this.events.has(event)) {
      return;
    }

    const listeners = this.events.get(event);
    const index = listeners.findIndex(listener => 
      listener.id === listenerOrId || listener.callback === listenerOrId
    );

    if (index !== -1) {
      listeners.splice(index, 1);
      
      // Clean up empty event arrays
      if (listeners.length === 0) {
        this.events.delete(event);
      }
    }
  }

  /**
   * Emit an event
   * @param {string} event - Event name
   * @param {*} data - Event data
   * @returns {boolean} True if event had listeners
   */
  emit(event, data) {
    if (!this.events.has(event)) {
      return false;
    }

    const listeners = this.events.get(event);
    const listenersToRemove = [];

    // Execute listeners
    for (const listener of listeners) {
      try {
        listener.callback(data, event);
        
        // Mark once listeners for removal
        if (listener.once) {
          listenersToRemove.push(listener.id);
        }
      } catch (error) {
        console.error(`Error in event listener for '${event}':`, error);
      }
    }

    // Remove once listeners
    listenersToRemove.forEach(id => this.off(event, id));

    return true;
  }

  /**
   * Emit an event asynchronously
   * @param {string} event - Event name
   * @param {*} data - Event data
   * @returns {Promise<boolean>} Promise resolving to true if event had listeners
   */
  async emitAsync(event, data) {
    if (!this.events.has(event)) {
      return false;
    }

    const listeners = this.events.get(event);
    const listenersToRemove = [];

    // Execute listeners asynchronously
    const promises = listeners.map(async (listener) => {
      try {
        await listener.callback(data, event);
        
        // Mark once listeners for removal
        if (listener.once) {
          listenersToRemove.push(listener.id);
        }
      } catch (error) {
        console.error(`Error in async event listener for '${event}':`, error);
      }
    });

    await Promise.all(promises);

    // Remove once listeners
    listenersToRemove.forEach(id => this.off(event, id));

    return true;
  }

  /**
   * Remove all listeners for an event or all events
   * @param {string} [event] - Event name (optional)
   */
  removeAllListeners(event) {
    if (event) {
      this.events.delete(event);
    } else {
      this.events.clear();
    }
  }

  /**
   * Get listener count for an event
   * @param {string} event - Event name
   * @returns {number} Number of listeners
   */
  listenerCount(event) {
    return this.events.has(event) ? this.events.get(event).length : 0;
  }

  /**
   * Get all event names
   * @returns {string[]} Array of event names
   */
  eventNames() {
    return Array.from(this.events.keys());
  }

  /**
   * Set maximum number of listeners per event
   * @param {number} max - Maximum listeners
   */
  setMaxListeners(max) {
    this.maxListeners = max;
  }

  /**
   * Create a namespaced event bus
   * @param {string} namespace - Namespace prefix
   * @returns {Object} Namespaced event bus methods
   */
  namespace(namespace) {
    const prefixEvent = (event) => `${namespace}:${event}`;
    
    return {
      on: (event, callback, options) => this.on(prefixEvent(event), callback, options),
      once: (event, callback, options) => this.once(prefixEvent(event), callback, options),
      off: (event, listenerOrId) => this.off(prefixEvent(event), listenerOrId),
      emit: (event, data) => this.emit(prefixEvent(event), data),
      emitAsync: (event, data) => this.emitAsync(prefixEvent(event), data)
    };
  }
}

// Create global event bus instance
const eventBus = new EventBus();

// Define standard events
export const EVENTS = {
  // Data events
  DATA_LOADED: 'data:loaded',
  DATA_ERROR: 'data:error',
  DATA_REFRESH: 'data:refresh',
  
  // UI events
  THEME_CHANGED: 'ui:theme-changed',
  COMPONENT_MOUNTED: 'ui:component-mounted',
  COMPONENT_UNMOUNTED: 'ui:component-unmounted',
  MODAL_OPENED: 'ui:modal-opened',
  MODAL_CLOSED: 'ui:modal-closed',
  
  // WebSocket events
  WS_CONNECTED: 'ws:connected',
  WS_DISCONNECTED: 'ws:disconnected',
  WS_MESSAGE: 'ws:message',
  WS_ERROR: 'ws:error',
  
  // Service events
  SERVICE_STATUS_CHANGED: 'service:status-changed',
  SERVICE_RESTART: 'service:restart',
  
  // Chart events
  CHART_UPDATED: 'chart:updated',
  CHART_RESIZED: 'chart:resized',
  
  // Error events
  ERROR_OCCURRED: 'error:occurred',
  ERROR_RESOLVED: 'error:resolved',
  
  // Performance events
  PERFORMANCE_METRIC: 'performance:metric',
  MEMORY_WARNING: 'performance:memory-warning'
};

export { EventBus };
export default eventBus;