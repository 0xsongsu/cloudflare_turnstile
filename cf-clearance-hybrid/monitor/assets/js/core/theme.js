/**
 * CF Clearance Monitor - Theme Management System
 * Handles theme switching, persistence, and system preference detection
 */

import { CONFIG } from './config.js';
import { EventBus } from './eventBus.js';

/**
 * Theme configuration object defining all theme-related styling
 */
export const THEME_CONFIG = {
  light: {
    name: 'light',
    label: '明亮主题',
    colors: {
      primary: '#667eea',
      primaryDark: '#5a67d8',
      primaryLight: '#7c8aed',
      secondary: '#764ba2',
      secondaryDark: '#6b4190',
      secondaryLight: '#8b5fb4',
      
      // Semantic colors
      success: '#27ae60',
      successLight: '#2ecc71',
      successDark: '#229954',
      warning: '#f39c12',
      warningLight: '#f1c40f',
      warningDark: '#e67e22',
      error: '#e74c3c',
      errorLight: '#ec7063',
      errorDark: '#c0392b',
      info: '#3498db',
      infoLight: '#5dade2',
      infoDark: '#2980b9',
      
      // Neutral colors
      white: '#ffffff',
      gray50: '#f8f9fa',
      gray100: '#f1f3f4',
      gray200: '#e9ecef',
      gray300: '#dee2e6',
      gray400: '#ced4da',
      gray500: '#adb5bd',
      gray600: '#6c757d',
      gray700: '#495057',
      gray800: '#343a40',
      gray900: '#212529',
      black: '#000000',
      
      // Text colors
      textPrimary: '#2c3e50',
      textSecondary: '#7f8c8d',
      textMuted: '#95a5a6',
      textInverse: '#ffffff',
      
      // Background colors
      backgroundPrimary: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      backgroundSecondary: '#f8f9fa',
      backgroundSurface: 'rgba(255, 255, 255, 0.95)',
      backgroundOverlay: 'rgba(255, 255, 255, 0.7)',
      
      // Border colors
      borderLight: 'rgba(255, 255, 255, 0.2)',
      borderMedium: 'rgba(0, 0, 0, 0.1)',
      borderDark: 'rgba(0, 0, 0, 0.2)'
    },
    shadows: {
      xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
      sm: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
      md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
      lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
      xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
      '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
      glass: '0 8px 32px rgba(0, 0, 0, 0.1)'
    },
    borderRadius: {
      none: '0',
      sm: '0.25rem',
      md: '0.375rem',
      lg: '0.5rem',
      xl: '0.75rem',
      '2xl': '1rem',
      '3xl': '1.5rem',
      full: '9999px'
    }
  },
  
  dark: {
    name: 'dark',
    label: '暗色主题',
    colors: {
      primary: '#667eea',
      primaryDark: '#5a67d8',
      primaryLight: '#7c8aed',
      secondary: '#764ba2',
      secondaryDark: '#6b4190',
      secondaryLight: '#8b5fb4',
      
      // Semantic colors (slightly adjusted for dark theme)
      success: '#2ecc71',
      successLight: '#58d68d',
      successDark: '#27ae60',
      warning: '#f1c40f',
      warningLight: '#f4d03f',
      warningDark: '#f39c12',
      error: '#ec7063',
      errorLight: '#f1948a',
      errorDark: '#e74c3c',
      info: '#5dade2',
      infoLight: '#85c1e9',
      infoDark: '#3498db',
      
      // Neutral colors (inverted for dark theme)
      white: '#ffffff',
      gray50: '#1a1a1a',
      gray100: '#2d2d2d',
      gray200: '#404040',
      gray300: '#525252',
      gray400: '#737373',
      gray500: '#a3a3a3',
      gray600: '#d4d4d4',
      gray700: '#e5e5e5',
      gray800: '#f5f5f5',
      gray900: '#fafafa',
      black: '#000000',
      
      // Text colors (adjusted for dark theme)
      textPrimary: '#f8f9fa',
      textSecondary: '#adb5bd',
      textMuted: '#6c757d',
      textInverse: '#212529',
      
      // Background colors (dark theme specific)
      backgroundPrimary: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
      backgroundSecondary: '#212529',
      backgroundSurface: 'rgba(33, 37, 41, 0.95)',
      backgroundOverlay: 'rgba(33, 37, 41, 0.7)',
      
      // Border colors (adjusted for dark theme)
      borderLight: 'rgba(255, 255, 255, 0.1)',
      borderMedium: 'rgba(255, 255, 255, 0.2)',
      borderDark: 'rgba(255, 255, 255, 0.3)'
    },
    shadows: {
      xs: '0 1px 2px 0 rgba(0, 0, 0, 0.3)',
      sm: '0 1px 3px 0 rgba(0, 0, 0, 0.4), 0 1px 2px 0 rgba(0, 0, 0, 0.3)',
      md: '0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -1px rgba(0, 0, 0, 0.3)',
      lg: '0 10px 15px -3px rgba(0, 0, 0, 0.4), 0 4px 6px -2px rgba(0, 0, 0, 0.3)',
      xl: '0 20px 25px -5px rgba(0, 0, 0, 0.4), 0 10px 10px -5px rgba(0, 0, 0, 0.2)',
      '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
      glass: '0 8px 32px rgba(0, 0, 0, 0.3)'
    },
    borderRadius: {
      none: '0',
      sm: '0.25rem',
      md: '0.375rem',
      lg: '0.5rem',
      xl: '0.75rem',
      '2xl': '1rem',
      '3xl': '1.5rem',
      full: '9999px'
    }
  }
};

/**
 * ThemeManager class handles all theme-related functionality
 * including switching, persistence, and system preference detection
 */
export class ThemeManager {
  constructor() {
    this.currentTheme = CONFIG.theme.default;
    this.systemTheme = 'light';
    this.mediaQuery = null;
    this.initialized = false;
    
    // Bind methods to preserve context
    this.handleSystemThemeChange = this.handleSystemThemeChange.bind(this);
  }

  /**
   * Initialize the theme manager
   * Sets up system theme detection and applies saved theme
   */
  async init() {
    try {
      // Set up system theme detection
      this.setupSystemThemeDetection();
      
      // Load saved theme preference
      this.loadSavedTheme();
      
      // Apply the initial theme
      await this.applyTheme(this.getEffectiveTheme());
      
      this.initialized = true;
      
      // Emit initialization complete event
      EventBus.emit('theme:initialized', {
        currentTheme: this.currentTheme,
        effectiveTheme: this.getEffectiveTheme()
      });
      
      console.log('ThemeManager initialized successfully');
    } catch (error) {
      console.error('Failed to initialize ThemeManager:', error);
      // Fallback to light theme
      await this.applyTheme('light');
    }
  }

  /**
   * Set up system theme preference detection
   */
  setupSystemThemeDetection() {
    if (window.matchMedia) {
      this.mediaQuery = window.matchMedia(CONFIG.theme.systemPreferenceQuery);
      this.systemTheme = this.mediaQuery.matches ? 'dark' : 'light';
      
      // Listen for system theme changes
      this.mediaQuery.addEventListener('change', this.handleSystemThemeChange);
    }
  }

  /**
   * Handle system theme preference changes
   * @param {MediaQueryListEvent} event - The media query change event
   */
  handleSystemThemeChange(event) {
    this.systemTheme = event.matches ? 'dark' : 'light';
    
    // If current theme is 'auto', apply the new system theme
    if (this.currentTheme === 'auto') {
      this.applyTheme(this.systemTheme);
    }
    
    // Emit system theme change event
    EventBus.emit('theme:systemChanged', {
      systemTheme: this.systemTheme,
      effectiveTheme: this.getEffectiveTheme()
    });
  }

  /**
   * Load saved theme preference from localStorage
   */
  loadSavedTheme() {
    try {
      const savedTheme = localStorage.getItem(CONFIG.theme.storageKey);
      if (savedTheme && ['light', 'dark', 'auto'].includes(savedTheme)) {
        this.currentTheme = savedTheme;
      }
    } catch (error) {
      console.warn('Failed to load saved theme preference:', error);
    }
  }

  /**
   * Save theme preference to localStorage
   * @param {string} theme - The theme to save
   */
  saveThemePreference(theme) {
    try {
      localStorage.setItem(CONFIG.theme.storageKey, theme);
    } catch (error) {
      console.warn('Failed to save theme preference:', error);
    }
  }

  /**
   * Get the effective theme (resolves 'auto' to actual theme)
   * @returns {string} The effective theme ('light' or 'dark')
   */
  getEffectiveTheme() {
    if (this.currentTheme === 'auto') {
      return this.systemTheme;
    }
    return this.currentTheme;
  }

  /**
   * Switch to a specific theme
   * @param {string} theme - The theme to switch to ('light', 'dark', or 'auto')
   * @returns {Promise<void>}
   */
  async switchTheme(theme) {
    if (!['light', 'dark', 'auto'].includes(theme)) {
      throw new Error(`Invalid theme: ${theme}`);
    }

    const previousTheme = this.currentTheme;
    const previousEffectiveTheme = this.getEffectiveTheme();
    
    this.currentTheme = theme;
    const newEffectiveTheme = this.getEffectiveTheme();
    
    // Only apply theme if the effective theme actually changed
    if (previousEffectiveTheme !== newEffectiveTheme) {
      await this.applyTheme(newEffectiveTheme);
    }
    
    // Save the preference
    this.saveThemePreference(theme);
    
    // Emit theme change event
    EventBus.emit('theme:changed', {
      previousTheme,
      currentTheme: this.currentTheme,
      effectiveTheme: newEffectiveTheme
    });
  }

  /**
   * Apply a theme to the document
   * @param {string} theme - The theme to apply ('light' or 'dark')
   * @returns {Promise<void>}
   */
  async applyTheme(theme) {
    if (!['light', 'dark'].includes(theme)) {
      throw new Error(`Cannot apply theme: ${theme}. Must be 'light' or 'dark'.`);
    }

    const themeConfig = THEME_CONFIG[theme];
    if (!themeConfig) {
      throw new Error(`Theme configuration not found for: ${theme}`);
    }

    // Set the data-theme attribute on the document element
    document.documentElement.setAttribute('data-theme', theme);
    
    // Apply theme-specific CSS custom properties
    this.applyCSSCustomProperties(themeConfig);
    
    // Add transition class for smooth theme switching
    document.body.classList.add('theme-transitioning');
    
    // Remove transition class after animation completes
    setTimeout(() => {
      document.body.classList.remove('theme-transitioning');
    }, CONFIG.ui.animationDuration);
    
    // Emit theme applied event
    EventBus.emit('theme:applied', {
      theme,
      config: themeConfig
    });
  }

  /**
   * Apply CSS custom properties for the given theme
   * @param {Object} themeConfig - The theme configuration object
   */
  applyCSSCustomProperties(themeConfig) {
    const root = document.documentElement;
    
    // Apply color properties
    Object.entries(themeConfig.colors).forEach(([key, value]) => {
      const cssVar = this.camelToKebab(key);
      root.style.setProperty(`--color-${cssVar}`, value);
    });
    
    // Apply shadow properties
    Object.entries(themeConfig.shadows).forEach(([key, value]) => {
      root.style.setProperty(`--shadow-${key}`, value);
    });
    
    // Apply border radius properties
    Object.entries(themeConfig.borderRadius).forEach(([key, value]) => {
      root.style.setProperty(`--radius-${key}`, value);
    });
  }

  /**
   * Convert camelCase to kebab-case
   * @param {string} str - The camelCase string
   * @returns {string} The kebab-case string
   */
  camelToKebab(str) {
    return str.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2').toLowerCase();
  }

  /**
   * Get the current theme
   * @returns {string} The current theme setting
   */
  getCurrentTheme() {
    return this.currentTheme;
  }

  /**
   * Get the system theme preference
   * @returns {string} The system theme preference
   */
  getSystemTheme() {
    return this.systemTheme;
  }

  /**
   * Get theme configuration for a specific theme
   * @param {string} theme - The theme name
   * @returns {Object|null} The theme configuration or null if not found
   */
  getThemeConfig(theme) {
    return THEME_CONFIG[theme] || null;
  }

  /**
   * Get all available themes
   * @returns {Array<Object>} Array of theme objects with name and label
   */
  getAvailableThemes() {
    return [
      { name: 'light', label: '明亮主题', icon: '☀️' },
      { name: 'dark', label: '暗色主题', icon: '🌙' },
      { name: 'auto', label: '跟随系统', icon: '🔄' }
    ];
  }

  /**
   * Check if the theme manager is initialized
   * @returns {boolean} True if initialized
   */
  isInitialized() {
    return this.initialized;
  }

  /**
   * Destroy the theme manager and clean up event listeners
   */
  destroy() {
    if (this.mediaQuery) {
      this.mediaQuery.removeEventListener('change', this.handleSystemThemeChange);
    }
    
    this.initialized = false;
    
    EventBus.emit('theme:destroyed');
  }
}

// Create and export a singleton instance
export const themeManager = new ThemeManager();

// Export default
export default ThemeManager;