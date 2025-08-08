package main

import (
	"cf-orchestrator/api"
	"cf-orchestrator/monitor"
	"cf-orchestrator/queue"
	"cf-orchestrator/worker"
	"log"
	"os"
	"os/signal"
	"syscall"

	"gopkg.in/yaml.v3"
)

type Config struct {
	Server struct {
		Port            int    `yaml:"port"`
		ReadTimeout     string `yaml:"read_timeout"`
		WriteTimeout    string `yaml:"write_timeout"`
		MaxRequestSize  string `yaml:"max_request_size"`
	} `yaml:"server"`
	Worker struct {
		MinWorkers          int    `yaml:"min_workers"`
		MaxWorkers          int    `yaml:"max_workers"`
		BrowsersPerWorker   int    `yaml:"browsers_per_worker"`
		MaxMemoryMB         int    `yaml:"max_memory_mb"`
		RestartThresholdMB  int    `yaml:"restart_threshold_mb"`
		HealthCheckInterval string `yaml:"health_check_interval"`
		StartupTimeout      string `yaml:"startup_timeout"`
		NodePath           string `yaml:"node_path"`
	} `yaml:"worker"`
	Queue struct {
		MaxSize         int               `yaml:"max_size"`
		TimeoutSeconds  int               `yaml:"timeout_seconds"`
		CleanupInterval string            `yaml:"cleanup_interval"`
		Priorities      map[string]int    `yaml:"priorities"`
	} `yaml:"queue"`
	Scaling struct {
		ScaleUpThreshold   int    `yaml:"scale_up_threshold"`
		ScaleDownThreshold int    `yaml:"scale_down_threshold"`
		ScaleCheckInterval string `yaml:"scale_check_interval"`
		CooldownPeriod     string `yaml:"cooldown_period"`
	} `yaml:"scaling"`
	Monitoring struct {
		EnableMetrics   bool   `yaml:"enable_metrics"`
		MetricsPort     int    `yaml:"metrics_port"`
		EnableWebsocket bool   `yaml:"enable_websocket"`
		WebsocketPath   string `yaml:"websocket_path"`
	} `yaml:"monitoring"`
	Logging struct {
		Level  string `yaml:"level"`
		Format string `yaml:"format"`
		File   string `yaml:"file"`
	} `yaml:"logging"`
}

var config Config

func loadConfig() error {
	data, err := os.ReadFile("config.yaml")
	if err != nil {
		return err
	}
	return yaml.Unmarshal(data, &config)
}

func main() {
	// Load configuration
	if err := loadConfig(); err != nil {
		log.Fatalf("Failed to load config: %v", err)
	}

	// Initialize components
	log.Println("🚀 Starting CF Clearance Orchestrator...")
	
	// Initialize request queue
	requestQueue := queue.NewPriorityQueue(config.Queue.MaxSize, config.Queue.Priorities)
	
	// Initialize worker manager
	workerManager := worker.NewManager(
		config.Worker.MinWorkers,
		config.Worker.MaxWorkers,
		config.Worker.NodePath,
		config.Worker.BrowsersPerWorker,
	)
	
	// Start worker manager
	if err := workerManager.Start(); err != nil {
		log.Fatalf("Failed to start worker manager: %v", err)
	}
	
	// Initialize resource monitor
	resourceMonitor := monitor.NewResourceMonitor(
		uint64(config.Worker.MaxMemoryMB),
		80.0, // CPU threshold percentage
	)
	
	// Set alert callback for resource alerts
	resourceMonitor.SetAlertCallback(func(alert monitor.Alert) {
		log.Printf("⚠️ Resource Alert [%s]: %s (%.1f/%.1f)", 
			alert.Severity, alert.Message, alert.Value, alert.Threshold)
		
		// Trigger GC on critical memory alerts
		if alert.Type == "memory" && alert.Severity == "critical" {
			resourceMonitor.ForceGC()
		}
	})
	
	// Start resource monitoring
	resourceMonitor.Start()
	
	// Initialize monitoring
	monitorService := monitor.NewService(workerManager, requestQueue)
	if config.Monitoring.EnableWebsocket {
		monitorService.StartWebSocket(config.Monitoring.WebsocketPath)
	}
	
	// Initialize API server
	apiServer := api.NewServer(
		config.Server.Port,
		workerManager,
		requestQueue,
		monitorService,
	)
	
	// Start API server in goroutine
	go func() {
		if err := apiServer.Start(); err != nil {
			log.Fatalf("Failed to start API server: %v", err)
		}
	}()
	
	log.Printf("✅ Orchestrator started on port %d", config.Server.Port)
	log.Printf("📊 Workers: min=%d, max=%d", config.Worker.MinWorkers, config.Worker.MaxWorkers)
	log.Printf("🌐 Browsers per worker: %d", config.Worker.BrowsersPerWorker)
	log.Printf("💾 Max concurrent requests: %d", config.Worker.MaxWorkers * config.Worker.BrowsersPerWorker)
	
	// Wait for interrupt signal
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)
	<-sigChan
	
	// Graceful shutdown
	log.Println("🛑 Shutting down orchestrator...")
	workerManager.Shutdown()
	log.Println("👋 Orchestrator stopped")
}