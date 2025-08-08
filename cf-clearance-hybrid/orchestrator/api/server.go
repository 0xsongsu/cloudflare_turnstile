package api

import (
	"cf-orchestrator/monitor"
	"cf-orchestrator/queue"
	"cf-orchestrator/worker"
	"fmt"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

type Server struct {
	port          int
	workerManager *worker.Manager
	requestQueue  *queue.PriorityQueue
	monitor       *monitor.Service
	router        *gin.Engine
}

type Request struct {
	Type       string                 `json:"type" binding:"required"`
	WebsiteURL string                 `json:"websiteUrl" binding:"required"`
	WebsiteKey string                 `json:"websiteKey"`
	Proxy      map[string]interface{} `json:"proxy"`
	AuthToken  string                 `json:"authToken"`
	Timeout    int                    `json:"timeout"`
	Priority   string                 `json:"priority"`
}

type Response struct {
	Success bool                   `json:"success"`
	Data    map[string]interface{} `json:"data,omitempty"`
	Error   map[string]interface{} `json:"error,omitempty"`
}

func NewServer(port int, wm *worker.Manager, rq *queue.PriorityQueue, ms *monitor.Service) *Server {
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Recovery())
	router.Use(gin.Logger())

	s := &Server{
		port:          port,
		workerManager: wm,
		requestQueue:  rq,
		monitor:       ms,
		router:        router,
	}

	s.setupRoutes()
	return s
}

func (s *Server) setupRoutes() {
	// Main API endpoint (compatible with original)
	s.router.POST("/", s.handleRequest)
	s.router.POST("/cf-clearance-scraper", s.handleRequest)

	// Health check
	s.router.GET("/health", s.healthCheck)

	// Monitoring endpoints
	s.router.GET("/api/monitor", s.getMonitorStatus)
	s.router.GET("/api/performance", s.getPerformanceStats)
	s.router.GET("/api/workers", s.getWorkerStatus)
	s.router.GET("/api/queue", s.getQueueStatus)
	s.router.GET("/api/recent-requests", s.getRecentRequests)
	s.router.GET("/api/time-series", s.getTimeSeries)

	// WebSocket for real-time monitoring
	s.router.GET("/ws", s.handleWebSocket)

	// Static files for monitoring dashboard
	s.router.Static("/monitor", "../monitor")
}

func (s *Server) handleRequest(c *gin.Context) {
	var req Request
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, Response{
			Success: false,
			Error: map[string]interface{}{
				"code":    "INVALID_REQUEST",
				"message": "Invalid request parameters",
				"details": err.Error(),
			},
		})
		return
	}

	// Map new API format to old format
	mode := s.mapRequestType(req.Type)
	if mode == "" {
		c.JSON(400, Response{
			Success: false,
			Error: map[string]interface{}{
				"code":    "INVALID_TYPE",
				"message": fmt.Sprintf("Invalid type: %s", req.Type),
			},
		})
		return
	}

	// Set default timeout
	if req.Timeout == 0 {
		req.Timeout = 60000
	}

	// Set default priority
	if req.Priority == "" {
		req.Priority = "normal"
	}

	// Create task
	task := &worker.Task{
		ID:        generateTaskID(),
		Mode:      mode,
		URL:       req.WebsiteURL,
		SiteKey:   req.WebsiteKey,
		Proxy:     req.Proxy,
		Timeout:   req.Timeout,
		Priority:  req.Priority,
		CreatedAt: time.Now(),
	}

	// Add to queue
	if !s.requestQueue.Enqueue(task) {
		c.JSON(429, Response{
			Success: false,
			Error: map[string]interface{}{
				"code":    "QUEUE_FULL",
				"message": "Request queue is full. Please try again later.",
			},
		})
		return
	}

	// Process task
	startTime := time.Now()
	result, err := s.workerManager.ProcessTask(task)
	responseTime := time.Since(startTime).Seconds()
	
	// Record metrics
	if err != nil {
		s.monitor.RecordRequest(false, responseTime)
		c.JSON(500, Response{
			Success: false,
			Error: map[string]interface{}{
				"code":    "PROCESSING_ERROR",
				"message": err.Error(),
			},
		})
		return
	}

	// Record successful request
	s.monitor.RecordRequest(true, responseTime)
	
	// Return response
	c.JSON(200, Response{
		Success: true,
		Data:    result,
	})
}

func (s *Server) mapRequestType(reqType string) string {
	switch reqType {
	case "cftoken":
		return "turnstile-min"
	case "cftoken_full":
		return "turnstile-max"
	case "cf5s":
		return "waf-session"
	case "source":
		return "source"
	default:
		return ""
	}
}

func (s *Server) healthCheck(c *gin.Context) {
	c.JSON(200, gin.H{
		"status":    "healthy",
		"timestamp": time.Now().Format(time.RFC3339),
		"workers":   s.workerManager.GetActiveWorkerCount(),
		"queue":     s.requestQueue.Size(),
	})
}

func (s *Server) getMonitorStatus(c *gin.Context) {
	stats := s.monitor.GetStats()
	c.JSON(200, stats)
}

func (s *Server) getPerformanceStats(c *gin.Context) {
	perf := s.monitor.GetPerformanceMetrics()
	// Wrap in data field for compatibility with monitor panel
	c.JSON(200, gin.H{
		"data": perf,
	})
}

func (s *Server) getWorkerStatus(c *gin.Context) {
	workers := s.workerManager.GetWorkerStatuses()
	c.JSON(200, gin.H{
		"workers": workers,
		"total":   len(workers),
		"active":  s.workerManager.GetActiveWorkerCount(),
	})
}

func (s *Server) getQueueStatus(c *gin.Context) {
	c.JSON(200, gin.H{
		"size":     s.requestQueue.Size(),
		"capacity": s.requestQueue.Capacity(),
		"stats":    s.requestQueue.GetStats(),
	})
}

func (s *Server) getRecentRequests(c *gin.Context) {
	// Return recent request history
	requests := s.monitor.GetRecentRequests()
	c.JSON(200, gin.H{
		"data": requests,
	})
}

func (s *Server) getTimeSeries(c *gin.Context) {
	// Return time series data for charts
	c.JSON(200, gin.H{
		"data": gin.H{
			"data": []map[string]interface{}{
				// TODO: Implement actual time series data
			},
		},
	})
}

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true // Allow all origins for now
	},
}

func (s *Server) handleWebSocket(c *gin.Context) {
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}
	defer conn.Close()

	s.monitor.AddWebSocketClient(conn)
	defer s.monitor.RemoveWebSocketClient(conn)

	// Keep connection alive
	for {
		_, _, err := conn.ReadMessage()
		if err != nil {
			break
		}
	}
}

func (s *Server) Start() error {
	addr := fmt.Sprintf(":%d", s.port)
	return s.router.Run(addr)
}

var globalTaskCounter uint64

func generateTaskID() string {
	// Use atomic counter to ensure unique IDs
	counter := atomic.AddUint64(&globalTaskCounter, 1)
	return fmt.Sprintf("task_%d_%d", time.Now().UnixNano(), counter)
}