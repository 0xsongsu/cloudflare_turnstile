/**
 * CF Clearance Monitor - Configuration Module
 * Centralized configuration for the monitoring application
 */

export const CONFIG = {
  // API Configuration
  api: {
    baseUrl: '',
    endpoints: {
      monitor: '/api/monitor',
      performance: '/api/performance',
      recentRequests: '/api/recent-requests',
      timeSeries: '/api/time-series',
      serviceRestart: '/api/service/restart'
    },
    timeout: 10000,
    retryAttempts: 3,
    retryDelay: 1000
  },

  // WebSocket Configuration
  websocket: {
    url: `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`,
    reconnectInterval: 5000,
    maxReconnectAttempts: 10,
    heartbeatInterval: 30000
  },

  // Update Intervals
  intervals: {
    dataRefresh: 2000,
    chartUpdate: 1000,
    heartbeat: 30000
  },

  // UI Configuration
  ui: {
    animationDuration: 300,
    toastDuration: 5000,
    loadingDelay: 500,
    debounceDelay: 300
  },

  // Theme Configuration
  theme: {
    default: 'auto', // 'light', 'dark', 'auto'
    storageKey: 'cf-monitor-theme',
    systemPreferenceQuery: '(prefers-color-scheme: dark)'
  },

  // Chart Configuration
  charts: {
    maxDataPoints: 50,
    updateInterval: 2000,
    colors: {
      primary: '#667eea',
      success: '#27ae60',
      warning: '#f39c12',
      error: '#e74c3c',
      info: '#3498db'
    },
    defaultOptions: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 300
      }
    }
  },

  // Grid Configuration
  grid: {
    breakpoints: {
      xs: 0,
      sm: 576,
      md: 768,
      lg: 992,
      xl: 1200,
      xxl: 1400
    },
    columns: {
      xs: 1,
      sm: 2,
      md: 3,
      lg: 4,
      xl: 4,
      xxl: 5
    },
    gap: '1.25rem'
  },

  // Status Configuration
  status: {
    operational: {
      label: '运行中',
      color: '#27ae60',
      icon: '🟢'
    },
    degraded: {
      label: '性能下降',
      color: '#f39c12',
      icon: '🟡'
    },
    offline: {
      label: '离线',
      color: '#e74c3c',
      icon: '🔴'
    }
  },

  // Request Type Configuration
  requestTypes: {
    cftoken: {
      label: 'Token',
      color: '#1ca8dd',
      icon: '🔑'
    },
    '5s': {
      label: '5s Bypass',
      color: '#e67e22',
      icon: '⚡'
    }
  },

  // Error Messages
  messages: {
    networkError: '网络连接异常，正在重试...',
    dataError: '数据加载失败',
    serviceUnavailable: '服务暂时不可用',
    restartSuccess: '服务重启成功！',
    restartFailed: '服务重启失败',
    confirmRestart: '确定要重启服务吗？'
  },

  // Feature Flags
  features: {
    enableWebSocket: true,
    enableAnimations: true,
    enableTooltips: true,
    enableKeyboardNavigation: true,
    enableDarkMode: true,
    enableCharts: true
  },

  // Performance Configuration
  performance: {
    enableVirtualScrolling: true,
    maxTableRows: 100,
    imageOptimization: true,
    lazyLoading: true
  },

  // Accessibility Configuration
  accessibility: {
    enableHighContrast: false,
    enableReducedMotion: false,
    enableScreenReader: true,
    focusOutlineWidth: '2px'
  }
};

// Environment-specific overrides
if (process?.env?.NODE_ENV === 'development') {
  CONFIG.api.timeout = 30000;
  CONFIG.intervals.dataRefresh = 5000;
  CONFIG.features.enableAnimations = false;
}

// Freeze configuration to prevent accidental modifications
Object.freeze(CONFIG);

export default CONFIG;