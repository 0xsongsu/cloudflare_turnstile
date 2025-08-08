# CF Clearance Monitor - Modular UI System

This directory contains the modernized, modular version of the CF Clearance monitoring interface.

## Project Structure

```
monitor/
├── assets/
│   ├── css/
│   │   ├── design-system.css      # Core design tokens and utilities
│   │   └── responsive-grid.css    # Responsive grid system
│   └── js/
│       ├── core/
│       │   ├── config.js          # Application configuration
│       │   └── eventBus.js        # Event management system
│       ├── utils/
│       │   ├── helpers.js         # Utility functions
│       │   └── dom.js             # DOM manipulation utilities
│       ├── components/
│       │   └── ResponsiveGrid.js  # Responsive grid component
│       └── main.js                # Application entry point
├── index.html                     # Original monitoring page
├── index-new.html                 # New modular monitoring page
└── README.md                      # This file
```

## Design System

### CSS Custom Properties (Design Tokens)

The design system uses CSS custom properties for consistent theming:

- **Colors**: Primary, secondary, semantic colors (success, warning, error, info)
- **Typography**: Font families, sizes, weights, line heights
- **Spacing**: Consistent spacing scale (xs to 6xl)
- **Shadows**: Multiple shadow levels for depth
- **Border Radius**: Consistent corner radius values
- **Transitions**: Standardized animation durations and easing

### Responsive Grid System

The responsive grid system provides:

- **Breakpoints**: xs (0px), sm (576px), md (768px), lg (992px), xl (1200px), xxl (1400px)
- **Grid Utilities**: Column spans, auto-fit layouts, gap controls
- **Flexbox Support**: Flex utilities for complex layouts
- **Mobile-First**: Progressive enhancement approach

### Utility Classes

Comprehensive utility classes for:

- Spacing (padding, margin)
- Typography (sizes, weights, colors)
- Display and positioning
- Flexbox and grid
- Borders and shadows
- Transitions and animations

## JavaScript Architecture

### Core Modules

#### Config (`core/config.js`)
Centralized configuration for:
- API endpoints and settings
- WebSocket configuration
- UI preferences
- Feature flags
- Performance settings

#### Event Bus (`core/eventBus.js`)
Event-driven architecture supporting:
- Component communication
- Namespaced events
- Priority-based listeners
- Async event handling
- Memory management

### Utility Modules

#### Helpers (`utils/helpers.js`)
Common utilities for:
- Time and duration formatting
- Data formatting (bytes, percentages)
- Debouncing and throttling
- Deep cloning and object manipulation
- Async operations with retry logic

#### DOM Utilities (`utils/dom.js`)
DOM manipulation helpers:
- Query selectors with context
- Element creation and manipulation
- Event handling with delegation
- Style and class management
- Viewport and dimension utilities

### Components

#### ResponsiveGrid (`components/ResponsiveGrid.js`)
Advanced grid component featuring:
- Automatic breakpoint detection
- Dynamic column calculation
- Item reordering and management
- Resize observation
- Event-driven updates

## Usage

### Basic Setup

1. Include the CSS files:
```html
<link rel="stylesheet" href="assets/css/design-system.css">
<link rel="stylesheet" href="assets/css/responsive-grid.css">
```

2. Include the JavaScript module:
```html
<script type="module" src="assets/js/main.js"></script>
```

### Using Design Tokens

```css
.my-component {
  background: var(--color-background-surface);
  padding: var(--spacing-lg);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-md);
  transition: var(--transition-normal);
}
```

### Using Utility Classes

```html
<div class="flex items-center justify-between p-lg rounded-xl shadow-md">
  <h2 class="text-xl font-semibold text-primary">Title</h2>
  <button class="btn btn-primary">Action</button>
</div>
```

### Using the Responsive Grid

```javascript
import { ResponsiveGrid } from './assets/js/components/ResponsiveGrid.js';

const grid = new ResponsiveGrid('.dashboard', {
  columns: {
    xs: 1,
    sm: 2,
    md: 3,
    lg: 4
  },
  minItemWidth: 300,
  gap: '1.25rem'
});
```

### Using the Event Bus

```javascript
import eventBus, { EVENTS } from './assets/js/core/eventBus.js';

// Listen for events
eventBus.on(EVENTS.DATA_LOADED, (data) => {
  console.log('Data loaded:', data);
});

// Emit events
eventBus.emit(EVENTS.DATA_REFRESH, { timestamp: Date.now() });
```

## Theme Support

The system supports light and dark themes through CSS custom properties:

```html
<!-- Auto theme (follows system preference) -->
<html data-theme="auto">

<!-- Light theme -->
<html data-theme="light">

<!-- Dark theme -->
<html data-theme="dark">
```

## Browser Support

- Modern browsers with ES6 module support
- CSS Grid and Flexbox support
- CSS Custom Properties support
- ResizeObserver API (with fallback)

## Migration from Legacy Code

The new system maintains backward compatibility while providing a migration path:

1. **index-new.html** demonstrates the new modular approach
2. Legacy JavaScript functions are preserved for compatibility
3. CSS classes can be gradually migrated to utility classes
4. Components can be incrementally modernized

## Performance Considerations

- CSS custom properties for efficient theme switching
- Event delegation for memory efficiency
- Debounced resize handlers
- Lazy loading support for components
- Memory leak prevention in event bus

## Development Guidelines

1. **Use design tokens** instead of hardcoded values
2. **Follow the utility-first approach** for styling
3. **Leverage the event bus** for component communication
4. **Write modular, reusable components**
5. **Test across different breakpoints**
6. **Consider accessibility** in all implementations

## Future Enhancements

This foundation supports future implementations of:
- Theme management system
- Advanced chart components
- Animation system
- Toast notification system
- Modal and dialog components
- Data visualization components
- WebSocket management
- Error handling system