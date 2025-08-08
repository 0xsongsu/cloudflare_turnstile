/**
 * CF Clearance Monitor - DOM Utilities
 * DOM manipulation and query utilities
 */

/**
 * Query selector with optional context
 * @param {string} selector - CSS selector
 * @param {Element} context - Context element (optional)
 * @returns {Element|null} Found element or null
 */
export function $(selector, context = document) {
  return context.querySelector(selector);
}

/**
 * Query selector all with optional context
 * @param {string} selector - CSS selector
 * @param {Element} context - Context element (optional)
 * @returns {NodeList} Found elements
 */
export function $$(selector, context = document) {
  return context.querySelectorAll(selector);
}

/**
 * Create element with attributes and content
 * @param {string} tag - HTML tag name
 * @param {Object} attributes - Element attributes
 * @param {string|Element|Array} content - Element content
 * @returns {Element} Created element
 */
export function createElement(tag, attributes = {}, content = null) {
  const element = document.createElement(tag);
  
  // Set attributes
  Object.entries(attributes).forEach(([key, value]) => {
    if (key === 'className' || key === 'class') {
      element.className = value;
    } else if (key === 'dataset') {
      Object.entries(value).forEach(([dataKey, dataValue]) => {
        element.dataset[dataKey] = dataValue;
      });
    } else if (key.startsWith('on') && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      element.setAttribute(key, value);
    }
  });
  
  // Set content
  if (content !== null) {
    if (typeof content === 'string') {
      element.textContent = content;
    } else if (content instanceof Element) {
      element.appendChild(content);
    } else if (Array.isArray(content)) {
      content.forEach(child => {
        if (typeof child === 'string') {
          element.appendChild(document.createTextNode(child));
        } else if (child instanceof Element) {
          element.appendChild(child);
        }
      });
    }
  }
  
  return element;
}

/**
 * Add class to element(s)
 * @param {Element|NodeList|string} elements - Element(s) or selector
 * @param {string|Array} classes - Class name(s) to add
 */
export function addClass(elements, classes) {
  const els = typeof elements === 'string' ? $$(elements) : 
              elements instanceof NodeList ? elements : [elements];
  const classArray = Array.isArray(classes) ? classes : [classes];
  
  els.forEach(el => {
    if (el && el.classList) {
      el.classList.add(...classArray);
    }
  });
}

/**
 * Remove class from element(s)
 * @param {Element|NodeList|string} elements - Element(s) or selector
 * @param {string|Array} classes - Class name(s) to remove
 */
export function removeClass(elements, classes) {
  const els = typeof elements === 'string' ? $$(elements) : 
              elements instanceof NodeList ? elements : [elements];
  const classArray = Array.isArray(classes) ? classes : [classes];
  
  els.forEach(el => {
    if (el && el.classList) {
      el.classList.remove(...classArray);
    }
  });
}

/**
 * Toggle class on element(s)
 * @param {Element|NodeList|string} elements - Element(s) or selector
 * @param {string} className - Class name to toggle
 * @param {boolean} force - Force add/remove (optional)
 */
export function toggleClass(elements, className, force) {
  const els = typeof elements === 'string' ? $$(elements) : 
              elements instanceof NodeList ? elements : [elements];
  
  els.forEach(el => {
    if (el && el.classList) {
      el.classList.toggle(className, force);
    }
  });
}

/**
 * Check if element has class
 * @param {Element|string} element - Element or selector
 * @param {string} className - Class name to check
 * @returns {boolean} True if element has class
 */
export function hasClass(element, className) {
  const el = typeof element === 'string' ? $(element) : element;
  return el && el.classList && el.classList.contains(className);
}

/**
 * Set CSS styles on element(s)
 * @param {Element|NodeList|string} elements - Element(s) or selector
 * @param {Object|string} styles - Styles object or CSS text
 */
export function setStyle(elements, styles) {
  const els = typeof elements === 'string' ? $$(elements) : 
              elements instanceof NodeList ? elements : [elements];
  
  els.forEach(el => {
    if (!el) return;
    
    if (typeof styles === 'string') {
      el.style.cssText = styles;
    } else {
      Object.entries(styles).forEach(([property, value]) => {
        el.style[property] = value;
      });
    }
  });
}

/**
 * Get computed style property
 * @param {Element|string} element - Element or selector
 * @param {string} property - CSS property name
 * @returns {string} Computed style value
 */
export function getStyle(element, property) {
  const el = typeof element === 'string' ? $(element) : element;
  if (!el) return '';
  
  return window.getComputedStyle(el).getPropertyValue(property);
}

/**
 * Show element(s)
 * @param {Element|NodeList|string} elements - Element(s) or selector
 * @param {string} display - Display value (optional, defaults to 'block')
 */
export function show(elements, display = 'block') {
  setStyle(elements, { display });
}

/**
 * Hide element(s)
 * @param {Element|NodeList|string} elements - Element(s) or selector
 */
export function hide(elements) {
  setStyle(elements, { display: 'none' });
}

/**
 * Toggle element visibility
 * @param {Element|NodeList|string} elements - Element(s) or selector
 * @param {string} display - Display value when showing (optional)
 */
export function toggle(elements, display = 'block') {
  const els = typeof elements === 'string' ? $$(elements) : 
              elements instanceof NodeList ? elements : [elements];
  
  els.forEach(el => {
    if (!el) return;
    
    const currentDisplay = getStyle(el, 'display');
    if (currentDisplay === 'none') {
      show(el, display);
    } else {
      hide(el);
    }
  });
}

/**
 * Get element dimensions
 * @param {Element|string} element - Element or selector
 * @returns {Object} Element dimensions
 */
export function getDimensions(element) {
  const el = typeof element === 'string' ? $(element) : element;
  if (!el) return { width: 0, height: 0 };
  
  const rect = el.getBoundingClientRect();
  return {
    width: rect.width,
    height: rect.height,
    top: rect.top,
    left: rect.left,
    right: rect.right,
    bottom: rect.bottom
  };
}

/**
 * Get element offset relative to document
 * @param {Element|string} element - Element or selector
 * @returns {Object} Element offset
 */
export function getOffset(element) {
  const el = typeof element === 'string' ? $(element) : element;
  if (!el) return { top: 0, left: 0 };
  
  const rect = el.getBoundingClientRect();
  return {
    top: rect.top + window.pageYOffset,
    left: rect.left + window.pageXOffset
  };
}

/**
 * Scroll element into view smoothly
 * @param {Element|string} element - Element or selector
 * @param {Object} options - Scroll options
 */
export function scrollIntoView(element, options = {}) {
  const el = typeof element === 'string' ? $(element) : element;
  if (!el) return;
  
  const defaultOptions = {
    behavior: 'smooth',
    block: 'center',
    inline: 'nearest'
  };
  
  el.scrollIntoView({ ...defaultOptions, ...options });
}

/**
 * Add event listener with optional delegation
 * @param {Element|string} element - Element, selector, or 'document'/'window'
 * @param {string} event - Event type
 * @param {Function|string} handler - Event handler or selector for delegation
 * @param {Function} delegatedHandler - Handler for delegated events
 * @param {Object} options - Event listener options
 * @returns {Function} Remove event listener function
 */
export function on(element, event, handler, delegatedHandler, options = {}) {
  let target;
  
  if (element === 'document') {
    target = document;
  } else if (element === 'window') {
    target = window;
  } else {
    target = typeof element === 'string' ? $(element) : element;
  }
  
  if (!target) return () => {};
  
  // Event delegation
  if (typeof handler === 'string' && typeof delegatedHandler === 'function') {
    const selector = handler;
    const actualHandler = (e) => {
      const delegatedTarget = e.target.closest(selector);
      if (delegatedTarget && target.contains(delegatedTarget)) {
        delegatedHandler.call(delegatedTarget, e);
      }
    };
    
    target.addEventListener(event, actualHandler, options);
    return () => target.removeEventListener(event, actualHandler, options);
  }
  
  // Regular event listener
  target.addEventListener(event, handler, options);
  return () => target.removeEventListener(event, handler, options);
}

/**
 * Remove event listener
 * @param {Element|string} element - Element, selector, or 'document'/'window'
 * @param {string} event - Event type
 * @param {Function} handler - Event handler
 * @param {Object} options - Event listener options
 */
export function off(element, event, handler, options = {}) {
  let target;
  
  if (element === 'document') {
    target = document;
  } else if (element === 'window') {
    target = window;
  } else {
    target = typeof element === 'string' ? $(element) : element;
  }
  
  if (target) {
    target.removeEventListener(event, handler, options);
  }
}

/**
 * Trigger custom event
 * @param {Element|string} element - Element or selector
 * @param {string} eventType - Event type
 * @param {*} detail - Event detail data
 * @param {Object} options - Event options
 */
export function trigger(element, eventType, detail = null, options = {}) {
  const el = typeof element === 'string' ? $(element) : element;
  if (!el) return;
  
  const event = new CustomEvent(eventType, {
    detail,
    bubbles: true,
    cancelable: true,
    ...options
  });
  
  el.dispatchEvent(event);
}

/**
 * Wait for DOM content to be loaded
 * @param {Function} callback - Callback function
 */
export function ready(callback) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', callback);
  } else {
    callback();
  }
}

/**
 * Create document fragment from HTML string
 * @param {string} html - HTML string
 * @returns {DocumentFragment} Document fragment
 */
export function createFragment(html) {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content;
}

/**
 * Insert HTML at specified position
 * @param {Element|string} element - Element or selector
 * @param {string} position - Position ('beforebegin', 'afterbegin', 'beforeend', 'afterend')
 * @param {string} html - HTML string
 */
export function insertHTML(element, position, html) {
  const el = typeof element === 'string' ? $(element) : element;
  if (el) {
    el.insertAdjacentHTML(position, html);
  }
}

/**
 * Empty element content
 * @param {Element|NodeList|string} elements - Element(s) or selector
 */
export function empty(elements) {
  const els = typeof elements === 'string' ? $$(elements) : 
              elements instanceof NodeList ? elements : [elements];
  
  els.forEach(el => {
    if (el) {
      while (el.firstChild) {
        el.removeChild(el.firstChild);
      }
    }
  });
}

/**
 * Remove element(s) from DOM
 * @param {Element|NodeList|string} elements - Element(s) or selector
 */
export function remove(elements) {
  const els = typeof elements === 'string' ? $$(elements) : 
              elements instanceof NodeList ? elements : [elements];
  
  els.forEach(el => {
    if (el && el.parentNode) {
      el.parentNode.removeChild(el);
    }
  });
}

/**
 * Clone element
 * @param {Element|string} element - Element or selector
 * @param {boolean} deep - Whether to clone children
 * @returns {Element} Cloned element
 */
export function clone(element, deep = true) {
  const el = typeof element === 'string' ? $(element) : element;
  return el ? el.cloneNode(deep) : null;
}

/**
 * Get/set element data attributes
 * @param {Element|string} element - Element or selector
 * @param {string} key - Data key (without 'data-' prefix)
 * @param {*} value - Value to set (optional)
 * @returns {*} Data value if getting, element if setting
 */
export function data(element, key, value) {
  const el = typeof element === 'string' ? $(element) : element;
  if (!el) return undefined;
  
  if (value !== undefined) {
    el.dataset[key] = value;
    return el;
  }
  
  return el.dataset[key];
}

/**
 * Focus element with optional delay
 * @param {Element|string} element - Element or selector
 * @param {number} delay - Delay in milliseconds (optional)
 */
export function focus(element, delay = 0) {
  const el = typeof element === 'string' ? $(element) : element;
  if (!el) return;
  
  if (delay > 0) {
    setTimeout(() => el.focus(), delay);
  } else {
    el.focus();
  }
}