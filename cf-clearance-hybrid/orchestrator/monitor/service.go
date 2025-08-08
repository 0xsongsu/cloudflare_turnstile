package monitor

import (
	"cf-orchestrator/queue"
	"cf-orchestrator/worker"
	"runtime"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

type Service struct {
	workerManager *worker.Manager
	requestQueue  *queue.PriorityQueue
	wsClients     map[*websocket.Conn]bool
	wsMu          sync.RWMutex
	metrics       *Metrics
	startTime     time.Time
}

type Metrics struct {
	TotalRequests   int64
	SuccessRequests int64
	FailedRequests  int64
	ResponseTimes   []float64
	RecentRequests  []RequestRecord
	mu              sync.RWMutex
}

type RequestRecord struct {
	Timestamp    time.Time `json:"timestamp"`
	Success      bool      `json:"success"`
	ResponseTime float64   `json:"response_time"`
	Method       string    `json:"method"`
	Path         string    `json:"path"`
}

func NewService(wm *worker.Manager, rq *queue.PriorityQueue) *Service {
	return &Service{
		workerManager: wm,
		requestQueue:  rq,
		wsClients:     make(map[*websocket.Conn]bool),
		metrics: &Metrics{
			ResponseTimes:  make([]float64, 0),
			RecentRequests: make([]RequestRecord, 0),
		},
		startTime: time.Now(),
	}
}

func (s *Service) StartWebSocket(path string) {
	go s.broadcastLoop()
}

func (s *Service) AddWebSocketClient(conn *websocket.Conn) {
	s.wsMu.Lock()
	s.wsClients[conn] = true
	s.wsMu.Unlock()
	
	// Send initial data
	s.sendToClient(conn, s.GetStats())
}

func (s *Service) RemoveWebSocketClient(conn *websocket.Conn) {
	s.wsMu.Lock()
	delete(s.wsClients, conn)
	s.wsMu.Unlock()
}

func (s *Service) broadcastLoop() {
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()
	
	for range ticker.C {
		stats := s.GetStats()
		s.broadcast(stats)
	}
}

func (s *Service) broadcast(data interface{}) {
	s.wsMu.RLock()
	clients := make([]*websocket.Conn, 0, len(s.wsClients))
	for conn := range s.wsClients {
		clients = append(clients, conn)
	}
	s.wsMu.RUnlock()
	
	for _, conn := range clients {
		if err := s.sendToClient(conn, data); err != nil {
			s.RemoveWebSocketClient(conn)
			conn.Close()
		}
	}
}

func (s *Service) sendToClient(conn *websocket.Conn, data interface{}) error {
	return conn.WriteJSON(data)
}

func (s *Service) GetStats() map[string]interface{} {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)
	
	workers := s.workerManager.GetWorkerStatuses()
	queueStats := s.requestQueue.GetStats()
	
	s.metrics.mu.RLock()
	avgResponseTime := s.calculateAvgResponseTime()
	successRate := float64(0)
	if s.metrics.TotalRequests > 0 {
		successRate = float64(s.metrics.SuccessRequests) / float64(s.metrics.TotalRequests) * 100
	}
	s.metrics.mu.RUnlock()
	
	return map[string]interface{}{
		"status": "operational",
		"service": map[string]interface{}{
			"name":    "CF Clearance Orchestrator",
			"version": "1.0.0",
			"uptime":  time.Since(s.startTime).Seconds(),
		},
		"workers": map[string]interface{}{
			"total":    len(workers),
			"active":   s.countActiveWorkers(workers),
			"healthy":  s.countHealthyWorkers(workers),
			"statuses": workers,
		},
		"queue": queueStats,
		"metrics": map[string]interface{}{
			"total_requests":     s.metrics.TotalRequests,
			"success_requests":   s.metrics.SuccessRequests,
			"failed_requests":    s.metrics.FailedRequests,
			"success_rate":       successRate,
			"avg_response_time":  avgResponseTime,
		},
		"system": map[string]interface{}{
			"cpu_cores":     runtime.NumCPU(),
			"goroutines":    runtime.NumGoroutine(),
			"memory_alloc":  m.Alloc / 1024 / 1024,      // MB
			"memory_sys":    m.Sys / 1024 / 1024,        // MB
			"gc_runs":       m.NumGC,
		},
		"timestamp": time.Now().Format(time.RFC3339),
	}
}

func (s *Service) GetPerformanceMetrics() map[string]interface{} {
	s.metrics.mu.RLock()
	defer s.metrics.mu.RUnlock()
	
	return map[string]interface{}{
		"total_requests":    s.metrics.TotalRequests,
		"success_requests":  s.metrics.SuccessRequests,
		"failed_requests":   s.metrics.FailedRequests,
		"avg_response_time": s.calculateAvgResponseTime(),
		"response_times":    s.getRecentResponseTimes(100),
		"success_rate":      s.calculateSuccessRate(),
	}
}

func (s *Service) RecordRequest(success bool, responseTime float64) {
	s.metrics.mu.Lock()
	defer s.metrics.mu.Unlock()
	
	s.metrics.TotalRequests++
	if success {
		s.metrics.SuccessRequests++
	} else {
		s.metrics.FailedRequests++
	}
	
	s.metrics.ResponseTimes = append(s.metrics.ResponseTimes, responseTime)
	
	// Keep only last 1000 response times
	if len(s.metrics.ResponseTimes) > 1000 {
		s.metrics.ResponseTimes = s.metrics.ResponseTimes[len(s.metrics.ResponseTimes)-1000:]
	}
	
	// Record request history
	record := RequestRecord{
		Timestamp:    time.Now(),
		Success:      success,
		ResponseTime: responseTime,
		Method:       "POST",
		Path:         "/",
	}
	s.metrics.RecentRequests = append(s.metrics.RecentRequests, record)
	
	// Keep only last 100 requests
	if len(s.metrics.RecentRequests) > 100 {
		s.metrics.RecentRequests = s.metrics.RecentRequests[len(s.metrics.RecentRequests)-100:]
	}
}

func (s *Service) GetRecentRequests() []RequestRecord {
	s.metrics.mu.RLock()
	defer s.metrics.mu.RUnlock()
	
	// Return a copy to avoid data races
	result := make([]RequestRecord, len(s.metrics.RecentRequests))
	copy(result, s.metrics.RecentRequests)
	return result
}

func (s *Service) calculateAvgResponseTime() float64 {
	if len(s.metrics.ResponseTimes) == 0 {
		return 0
	}
	
	sum := float64(0)
	for _, rt := range s.metrics.ResponseTimes {
		sum += rt
	}
	return sum / float64(len(s.metrics.ResponseTimes))
}

func (s *Service) calculateSuccessRate() float64 {
	if s.metrics.TotalRequests == 0 {
		return 0
	}
	return float64(s.metrics.SuccessRequests) / float64(s.metrics.TotalRequests) * 100
}

func (s *Service) getRecentResponseTimes(count int) []float64 {
	if len(s.metrics.ResponseTimes) <= count {
		return s.metrics.ResponseTimes
	}
	return s.metrics.ResponseTimes[len(s.metrics.ResponseTimes)-count:]
}

func (s *Service) countActiveWorkers(workers []map[string]interface{}) int {
	count := 0
	for _, w := range workers {
		if running, ok := w["running"].(bool); ok && running {
			count++
		}
	}
	return count
}

func (s *Service) countHealthyWorkers(workers []map[string]interface{}) int {
	count := 0
	for _, w := range workers {
		if healthy, ok := w["healthy"].(bool); ok && healthy {
			count++
		}
	}
	return count
}