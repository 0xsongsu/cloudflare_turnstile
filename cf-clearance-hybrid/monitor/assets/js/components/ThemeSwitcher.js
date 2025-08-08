/**
 * CF Clearance Monitor - Theme Switcher Component
 * Provides UI for switching between light, dark, and auto themes
 */

import { themeManager } from '../core/theme.js';
import { EventBus } from '../core/eventBus.js';
import { CONFIG } from '../core/config.js';

/**
 * ThemeSwitcher component class
 * Creates and manages the theme switching UI
 */
export class ThemeSwitcher {
  constructor(container) {
    this.container = container;
    this.element = null;
    this.dropdown = null;
    this.isOpen = false;
    this.currentTheme = 'auto';
    
    // Bind methods to preserve context
    this.handleThemeChange = this.handleThemeChange.bind(this);
    this.handleClickOutside = this.handleClickOutside.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.toggleDropdown = this.toggleDropdown.bind(this);
  }

  /**
   * Initialize the theme switcher component
   */
  init() {
    this.createElements();
    this.attachEventListeners();
    this.updateCurrentTheme();
    
    console.log('ThemeSwitcher initialized');
  }

  /**
   * Create the theme switcher DOM elements
   */
  createElements() {
    // Main theme switcher container
    this.element = document.createElement('div');
    this.element.className = 'theme-switcher';
    this.element.setAttribute('role', 'combobox');
    this.element.setAttribute('aria-expanded', 'false');
    this.element.setAttribute('aria-haspopup', 'listbox');
    this.element.setAttribute('aria-label', '主题切换');

    // Theme switcher button
    const button = document.createElement('button');
    button.className = 'theme-switcher__button';
    button.type = 'button';
    button.setAttribute('aria-label', '切换主题');
    button.innerHTML = `
      <span class="theme-switcher__icon" aria-hidden="true">🔄</span>
      <span class="theme-switcher__label">主题</span>
      <svg class="theme-switcher__chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M4 6L8 10L12 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;

    // Theme options dropdown
    this.dropdown = document.createElement('div');
    this.dropdown.className = 'theme-switcher__dropdown';
    this.dropdown.setAttribute('role', 'listbox');
    this.dropdown.setAttribute('aria-label', '主题选项');

    // Create theme options
    const themes = themeManager.getAvailableThemes();
    themes.forEach((theme, index) => {
      const option = document.createElement('button');
      option.className = 'theme-switcher__option';
      option.type = 'button';
      option.setAttribute('role', 'option');
      option.setAttribute('data-theme', theme.name);
      option.setAttribute('aria-selected', 'false');
      option.setAttribute('tabindex', '-1');
      
      option.innerHTML = `
        <span class="theme-switcher__option-icon" aria-hidden="true">${theme.icon}</span>
        <span class="theme-switcher__option-label">${theme.label}</span>
        <svg class="theme-switcher__option-check" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M13.5 4.5L6 12L2.5 8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;

      this.dropdown.appendChild(option);
    });

    // Assemble the component
    this.element.appendChild(button);
    this.element.appendChild(this.dropdown);

    // Add to container
    if (this.container) {
      this.container.appendChild(this.element);
    }
  }

  /**
   * Attach event listeners
   */
  attachEventListeners() {
    // Button click to toggle dropdown
    const button = this.element.querySelector('.theme-switcher__button');
    button.addEventListener('click', this.toggleDropdown);

    // Option clicks
    const options = this.element.querySelectorAll('.theme-switcher__option');
    options.forEach(option => {
      option.addEventListener('click', (e) => {
        const theme = e.currentTarget.getAttribute('data-theme');
        this.selectTheme(theme);
      });
    });

    // Keyboard navigation
    this.element.addEventListener('keydown', this.handleKeyDown);

    // Click outside to close
    document.addEventListener('click', this.handleClickOutside);

    // Listen for theme changes from other sources
    EventBus.on('theme:changed', this.handleThemeChange);
    EventBus.on('theme:systemChanged', this.handleThemeChange);
  }

  /**
   * Handle theme changes from the theme manager
   * @param {Object} event - Theme change event data
   */
  handleThemeChange(event) {
    this.currentTheme = event.currentTheme || event.effectiveTheme;
    this.updateUI();
  }

  /**
   * Toggle the dropdown open/closed state
   */
  toggleDropdown() {
    this.isOpen = !this.isOpen;
    this.updateDropdownState();
  }

  /**
   * Open the dropdown
   */
  openDropdown() {
    this.isOpen = true;
    this.updateDropdownState();
  }

  /**
   * Close the dropdown
   */
  closeDropdown() {
    this.isOpen = false;
    this.updateDropdownState();
  }

  /**
   * Update the dropdown open/closed state
   */
  updateDropdownState() {
    this.element.setAttribute('aria-expanded', this.isOpen.toString());
    this.dropdown.classList.toggle('theme-switcher__dropdown--open', this.isOpen);
    
    if (this.isOpen) {
      // Focus the first option when opening
      const firstOption = this.dropdown.querySelector('.theme-switcher__option');
      if (firstOption) {
        firstOption.setAttribute('tabindex', '0');
        firstOption.focus();
      }
    } else {
      // Reset tabindex when closing
      const options = this.dropdown.querySelectorAll('.theme-switcher__option');
      options.forEach(option => {
        option.setAttribute('tabindex', '-1');
      });
    }
  }

  /**
   * Select a theme
   * @param {string} theme - The theme to select
   */
  async selectTheme(theme) {
    try {
      await themeManager.switchTheme(theme);
      this.closeDropdown();
      
      // Focus back to the button
      const button = this.element.querySelector('.theme-switcher__button');
      button.focus();
      
    } catch (error) {
      console.error('Failed to switch theme:', error);
    }
  }

  /**
   * Update the current theme from theme manager
   */
  updateCurrentTheme() {
    this.currentTheme = themeManager.getCurrentTheme();
    this.updateUI();
  }

  /**
   * Update the UI to reflect the current theme
   */
  updateUI() {
    const button = this.element.querySelector('.theme-switcher__button');
    const icon = button.querySelector('.theme-switcher__icon');
    const label = button.querySelector('.theme-switcher__label');
    const options = this.element.querySelectorAll('.theme-switcher__option');

    // Find the current theme configuration
    const themes = themeManager.getAvailableThemes();
    const currentThemeConfig = themes.find(t => t.name === this.currentTheme);

    if (currentThemeConfig) {
      // Update button
      icon.textContent = currentThemeConfig.icon;
      label.textContent = currentThemeConfig.label;
      button.setAttribute('aria-label', `当前主题: ${currentThemeConfig.label}`);
    }

    // Update options
    options.forEach(option => {
      const optionTheme = option.getAttribute('data-theme');
      const isSelected = optionTheme === this.currentTheme;
      
      option.setAttribute('aria-selected', isSelected.toString());
      option.classList.toggle('theme-switcher__option--selected', isSelected);
    });
  }

  /**
   * Handle keyboard navigation
   * @param {KeyboardEvent} event - The keyboard event
   */
  handleKeyDown(event) {
    const { key } = event;
    
    if (!this.isOpen) {
      // When closed, Enter or Space opens the dropdown
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        this.openDropdown();
      }
      return;
    }

    // When open, handle navigation
    const options = Array.from(this.dropdown.querySelectorAll('.theme-switcher__option'));
    const currentIndex = options.findIndex(option => option === document.activeElement);

    switch (key) {
      case 'Escape':
        event.preventDefault();
        this.closeDropdown();
        this.element.querySelector('.theme-switcher__button').focus();
        break;

      case 'ArrowDown':
        event.preventDefault();
        const nextIndex = currentIndex < options.length - 1 ? currentIndex + 1 : 0;
        this.focusOption(options[nextIndex]);
        break;

      case 'ArrowUp':
        event.preventDefault();
        const prevIndex = currentIndex > 0 ? currentIndex - 1 : options.length - 1;
        this.focusOption(options[prevIndex]);
        break;

      case 'Enter':
      case ' ':
        event.preventDefault();
        if (currentIndex >= 0) {
          const theme = options[currentIndex].getAttribute('data-theme');
          this.selectTheme(theme);
        }
        break;

      case 'Home':
        event.preventDefault();
        this.focusOption(options[0]);
        break;

      case 'End':
        event.preventDefault();
        this.focusOption(options[options.length - 1]);
        break;
    }
  }

  /**
   * Focus a specific option
   * @param {HTMLElement} option - The option to focus
   */
  focusOption(option) {
    // Remove tabindex from all options
    const options = this.dropdown.querySelectorAll('.theme-switcher__option');
    options.forEach(opt => opt.setAttribute('tabindex', '-1'));
    
    // Set tabindex and focus the target option
    option.setAttribute('tabindex', '0');
    option.focus();
  }

  /**
   * Handle clicks outside the component
   * @param {MouseEvent} event - The click event
   */
  handleClickOutside(event) {
    if (this.isOpen && !this.element.contains(event.target)) {
      this.closeDropdown();
    }
  }

  /**
   * Destroy the component and clean up event listeners
   */
  destroy() {
    // Remove event listeners
    document.removeEventListener('click', this.handleClickOutside);
    EventBus.off('theme:changed', this.handleThemeChange);
    EventBus.off('theme:systemChanged', this.handleThemeChange);

    // Remove from DOM
    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }

    // Clear references
    this.element = null;
    this.dropdown = null;
    this.container = null;
  }
}

export default ThemeSwitcher;