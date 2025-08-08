package monitor

import (
	"log"
	"runtime"
	"sync"
	"time"
)

// ResourceMonitor tracks system resource usage
type ResourceMonitor struct {
	mu              sync.RWMutex
	memoryThreshold uint64
	cpuThreshold    float64
	metrics         *Metrics
	alertCallback   func(alert Alert)
}

// Metrics holds current system metrics
type Metrics struct {
	MemoryUsed      uint64    `json:"memory_used"`
	MemoryTotal     uint64    `json:"memory_total"`
	MemoryPercent   float64   `json:"memory_percent"`
	CPUPercent      float64   `json:"cpu_percent"`
	GoroutineCount  int       `json:"goroutine_count"`
	WorkerCount     int       `json:"worker_count"`
	RequestRate     float64   `json:"request_rate"`
	ErrorRate       float64   `json:"error_rate"`
	Timestamp       time.Time `json:"timestamp"`
}

// Alert represents a resource alert
type Alert struct {
	Type      string    `json:"type"`
	Severity  string    `json:"severity"`
	Message   string    `json:"message"`
	Value     float64   `json:"value"`
	Threshold float64   `json:"threshold"`
	Timestamp time.Time `json:"timestamp"`
}

// NewResourceMonitor creates a new resource monitor
func NewResourceMonitor(memoryThresholdMB uint64, cpuThreshold float64) *ResourceMonitor {
	return &ResourceMonitor{
		memoryThreshold: memoryThresholdMB * 1024 * 1024, // Convert MB to bytes
		cpuThreshold:    cpuThreshold,
		metrics:         &Metrics{},
	}
}

// SetAlertCallback sets the callback for resource alerts
func (rm *ResourceMonitor) SetAlertCallback(callback func(Alert)) {
	rm.mu.Lock()
	defer rm.mu.Unlock()
	rm.alertCallback = callback
}

// Start begins monitoring resources
func (rm *ResourceMonitor) Start() {
	go rm.monitorLoop()
}

// monitorLoop continuously monitors resources
func (rm *ResourceMonitor) monitorLoop() {
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	for range ticker.C {
		rm.collectMetrics()
		rm.checkThresholds()
	}
}

// collectMetrics gathers current system metrics
func (rm *ResourceMonitor) collectMetrics() {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)

	rm.mu.Lock()
	defer rm.mu.Unlock()

	rm.metrics.MemoryUsed = m.Alloc
	rm.metrics.MemoryTotal = m.TotalAlloc
	rm.metrics.MemoryPercent = float64(m.Alloc) / float64(rm.memoryThreshold) * 100
	rm.metrics.GoroutineCount = runtime.NumGoroutine()
	rm.metrics.Timestamp = time.Now()

	// Log metrics periodically
	if rm.metrics.Timestamp.Unix()%30 == 0 { // Log every 30 seconds
		log.Printf("📊 Resource Metrics: Memory: %.1f%% (%.1fMB/%.1fMB), Goroutines: %d",
			rm.metrics.MemoryPercent,
			float64(rm.metrics.MemoryUsed)/(1024*1024),
			float64(rm.memoryThreshold)/(1024*1024),
			rm.metrics.GoroutineCount)
	}
}

// checkThresholds checks if any thresholds are exceeded
func (rm *ResourceMonitor) checkThresholds() {
	rm.mu.RLock()
	metrics := *rm.metrics
	callback := rm.alertCallback
	rm.mu.RUnlock()

	// Check memory threshold
	if metrics.MemoryUsed > rm.memoryThreshold*85/100 { // Alert at 85% of threshold
		alert := Alert{
			Type:      "memory",
			Severity:  "warning",
			Message:   "Memory usage approaching limit",
			Value:     float64(metrics.MemoryUsed) / (1024 * 1024),
			Threshold: float64(rm.memoryThreshold) / (1024 * 1024),
			Timestamp: time.Now(),
		}
		if metrics.MemoryUsed > rm.memoryThreshold*95/100 {
			alert.Severity = "critical"
			alert.Message = "Memory usage critical"
		}
		if callback != nil {
			callback(alert)
		}
	}

	// Check goroutine count (potential goroutine leak)
	if metrics.GoroutineCount > 1000 {
		alert := Alert{
			Type:      "goroutine",
			Severity:  "warning",
			Message:   "High goroutine count detected",
			Value:     float64(metrics.GoroutineCount),
			Threshold: 1000,
			Timestamp: time.Now(),
		}
		if metrics.GoroutineCount > 5000 {
			alert.Severity = "critical"
		}
		if callback != nil {
			callback(alert)
		}
	}
}

// GetMetrics returns current metrics
func (rm *ResourceMonitor) GetMetrics() Metrics {
	rm.mu.RLock()
	defer rm.mu.RUnlock()
	return *rm.metrics
}

// UpdateWorkerMetrics updates worker-related metrics
func (rm *ResourceMonitor) UpdateWorkerMetrics(workerCount int, requestRate, errorRate float64) {
	rm.mu.Lock()
	defer rm.mu.Unlock()
	
	rm.metrics.WorkerCount = workerCount
	rm.metrics.RequestRate = requestRate
	rm.metrics.ErrorRate = errorRate
}

// ForceGC forces garbage collection and returns memory freed
func (rm *ResourceMonitor) ForceGC() uint64 {
	var m1, m2 runtime.MemStats
	runtime.ReadMemStats(&m1)
	runtime.GC()
	runtime.ReadMemStats(&m2)
	
	freed := m1.Alloc - m2.Alloc
	log.Printf("♻️ Garbage collection freed %.1fMB", float64(freed)/(1024*1024))
	return freed
}

// ShouldRestartWorker determines if a worker should be restarted based on metrics
func (rm *ResourceMonitor) ShouldRestartWorker(memoryUsageMB int64, requestCount int, uptime time.Duration) bool {
	// Restart if memory usage exceeds 3.5GB
	if memoryUsageMB > 3500 {
		log.Printf("🔄 Worker restart recommended: memory usage %.1fGB", float64(memoryUsageMB)/1024)
		return true
	}
	
	// Restart if processed too many requests
	if requestCount > 1000 {
		log.Printf("🔄 Worker restart recommended: %d requests processed", requestCount)
		return true
	}
	
	// Restart if running for too long
	if uptime > 2*time.Hour {
		log.Printf("🔄 Worker restart recommended: uptime %v", uptime)
		return true
	}
	
	return false
}