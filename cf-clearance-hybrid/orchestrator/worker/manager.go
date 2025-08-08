package worker

import (
	"errors"
	"fmt"
	"log"
	"sync"
	"time"
)

type Manager struct {
	minWorkers        int
	maxWorkers        int
	nodePath          string
	browsersPerWorker int
	workers           []*Worker
	workerPool        chan *Worker
	mu                sync.RWMutex
	taskChannel       chan *Task
	resultChannel     chan *TaskResult
	shutdown          chan bool
}

type Task struct {
	ID        string                 `json:"id"`
	Mode      string                 `json:"mode"`
	URL       string                 `json:"url"`
	SiteKey   string                 `json:"siteKey,omitempty"`
	Proxy     map[string]interface{} `json:"proxy,omitempty"`
	Timeout   int                    `json:"timeout"`
	Priority  string                 `json:"priority"`
	CreatedAt time.Time              `json:"created_at"`
}

type TaskResult struct {
	TaskID  string                 `json:"task_id"`
	Success bool                   `json:"success"`
	Data    map[string]interface{} `json:"data,omitempty"`
	Error   string                 `json:"error,omitempty"`
}

func NewManager(minWorkers, maxWorkers int, nodePath string, browsersPerWorker int) *Manager {
	return &Manager{
		minWorkers:        minWorkers,
		maxWorkers:        maxWorkers,
		nodePath:          nodePath,
		browsersPerWorker: browsersPerWorker,
		workers:           make([]*Worker, 0),
		workerPool:        make(chan *Worker, maxWorkers),
		taskChannel:       make(chan *Task, maxWorkers*browsersPerWorker),
		resultChannel:     make(chan *TaskResult, maxWorkers*browsersPerWorker),
		shutdown:          make(chan bool),
	}
}

func (m *Manager) Start() error {
	log.Printf("Starting worker manager with %d initial workers", m.minWorkers)
	
	// Start minimum number of workers
	for i := 0; i < m.minWorkers; i++ {
		if err := m.spawnWorker(); err != nil {
			return fmt.Errorf("failed to spawn worker %d: %v", i, err)
		}
	}
	
	// Start task dispatcher
	go m.taskDispatcher()
	
	// Start health checker
	go m.healthChecker()
	
	// Start auto-scaler
	go m.autoScaler()
	
	return nil
}

func (m *Manager) spawnWorker() error {
	m.mu.Lock()
	defer m.mu.Unlock()
	
	if len(m.workers) >= m.maxWorkers {
		return errors.New("maximum worker limit reached")
	}
	
	worker := NewWorker(fmt.Sprintf("worker-%d", len(m.workers)+1), m.nodePath, m.browsersPerWorker)
	if err := worker.Start(); err != nil {
		return err
	}
	
	m.workers = append(m.workers, worker)
	
	// Add to worker pool only after worker is ready
	// Wait for browser initialization before adding to pool
	go func() {
		// Give worker time to initialize browser
		time.Sleep(3 * time.Second)
		
		// Check if worker is healthy before adding to pool
		if worker.IsHealthy() {
			m.workerPool <- worker
			log.Printf("✅ Worker %s added to pool", worker.ID)
		} else {
			log.Printf("⚠️ Worker %s failed health check, not adding to pool", worker.ID)
		}
	}()
	
	log.Printf("✅ Spawned worker: %s", worker.ID)
	return nil
}

func (m *Manager) killWorker(workerID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	
	for i, w := range m.workers {
		if w.ID == workerID {
			if err := w.Stop(); err != nil {
				return err
			}
			// Remove from slice
			m.workers = append(m.workers[:i], m.workers[i+1:]...)
			log.Printf("❌ Killed worker: %s", workerID)
			return nil
		}
	}
	return fmt.Errorf("worker %s not found", workerID)
}

func (m *Manager) taskDispatcher() {
	for {
		select {
		case task := <-m.taskChannel:
			// Get available worker from pool
			worker := <-m.workerPool
			
			// Send task to worker
			go func(w *Worker, t *Task) {
				// Process the task
				result := w.ProcessTask(t)
				
				// Send result to channel
				m.resultChannel <- result
				
				// Return worker to pool AFTER task is completed
				m.workerPool <- w
			}(worker, task)
			
		case <-m.shutdown:
			return
		}
	}
}

func (m *Manager) healthChecker() {
	ticker := time.NewTicker(10 * time.Second)
	defer ticker.Stop()
	
	for {
		select {
		case <-ticker.C:
			m.mu.RLock()
			workers := make([]*Worker, len(m.workers))
			copy(workers, m.workers)
			m.mu.RUnlock()
			
			for _, worker := range workers {
				// Enhanced health check with multiple criteria
				status := worker.GetStatus()
				
				// Check basic health
				if !worker.IsHealthy() {
					log.Printf("⚠️ Worker %s is unhealthy, restarting...", worker.ID)
					m.restartWorker(worker.ID)
					continue
				}
				
				// Check memory usage (4GB threshold)
				if memUsage, ok := status["memory_usage"].(int64); ok {
					memMB := memUsage / (1024 * 1024)
					if memMB > 3500 { // Restart at 3.5GB to prevent hitting 4GB limit
						log.Printf("⚠️ Worker %s memory too high (%dMB), restarting...", worker.ID, memMB)
						m.restartWorker(worker.ID)
						continue
					}
				}
				
				// Check request count (restart after 1000 requests)
				if reqCount, ok := status["request_count"].(int); ok {
					if reqCount > 1000 {
						log.Printf("⚠️ Worker %s processed too many requests (%d), restarting...", worker.ID, reqCount)
						m.restartWorker(worker.ID)
						continue
					}
				}
				
				// Check uptime (restart after 2 hours)
				if startTime, ok := status["start_time"].(time.Time); ok {
					uptime := time.Since(startTime)
					if uptime > 2*time.Hour {
						log.Printf("⚠️ Worker %s running too long (%v), restarting...", worker.ID, uptime)
						m.restartWorker(worker.ID)
					}
				}
			}
			
		case <-m.shutdown:
			return
		}
	}
}

func (m *Manager) restartWorker(workerID string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	
	for i, w := range m.workers {
		if w.ID == workerID {
			// Stop old worker gracefully
			log.Printf("🔄 Stopping worker %s for restart...", workerID)
			w.Stop()
			
			// Wait a moment for cleanup
			time.Sleep(2 * time.Second)
			
			// Create new worker with same ID
			newWorker := NewWorker(workerID, m.nodePath, m.browsersPerWorker)
			
			// Try to start with retries
			var err error
			for retries := 0; retries < 3; retries++ {
				err = newWorker.Start()
				if err == nil {
					break
				}
				log.Printf("Retry %d: Failed to restart worker %s: %v", retries+1, workerID, err)
				time.Sleep(3 * time.Second)
			}
			
			if err != nil {
				log.Printf("❌ Failed to restart worker %s after 3 retries: %v", workerID, err)
				// Remove failed worker from list
				m.workers = append(m.workers[:i], m.workers[i+1:]...)
				// Spawn a new worker if below minimum
				if len(m.workers) < m.minWorkers {
					go func() {
						time.Sleep(5 * time.Second)
						m.spawnWorker()
					}()
				}
				return
			}
			
			m.workers[i] = newWorker
			
			// Add to worker pool after successful restart
			go func() {
				time.Sleep(3 * time.Second)
				if newWorker.IsHealthy() {
					m.workerPool <- newWorker
					log.Printf("✅ Worker %s restarted and added to pool", workerID)
				}
			}()
			
			log.Printf("✅ Successfully restarted worker: %s", workerID)
			return
		}
	}
}

func (m *Manager) autoScaler() {
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()
	
	for {
		select {
		case <-ticker.C:
			queueSize := len(m.taskChannel)
			workerCount := m.GetActiveWorkerCount()
			
			// Calculate load percentage
			maxCapacity := workerCount * m.browsersPerWorker
			loadPercent := 0
			if maxCapacity > 0 {
				loadPercent = (queueSize * 100) / maxCapacity
			}
			
			// Scale up if load is high
			if loadPercent > 70 && workerCount < m.maxWorkers {
				log.Printf("📈 High load (%d%%), scaling up...", loadPercent)
				m.spawnWorker()
			}
			
			// Scale down if load is low
			if loadPercent < 30 && workerCount > m.minWorkers {
				log.Printf("📉 Low load (%d%%), scaling down...", loadPercent)
				m.mu.RLock()
				if len(m.workers) > 0 {
					lastWorkerID := m.workers[len(m.workers)-1].ID
					m.mu.RUnlock()
					m.killWorker(lastWorkerID)
				} else {
					m.mu.RUnlock()
				}
			}
			
		case <-m.shutdown:
			return
		}
	}
}

func (m *Manager) ProcessTask(task *Task) (map[string]interface{}, error) {
	// Send task to dispatcher
	select {
	case m.taskChannel <- task:
		// Wait for result with proper timeout
		timeout := time.Duration(task.Timeout) * time.Millisecond
		if timeout < 5*time.Second {
			timeout = 5 * time.Second
		}
		
		// Wait for the matching result
		for {
			select {
			case result := <-m.resultChannel:
				// Check if this is our task's result
				if result.TaskID == task.ID {
					if result.Success {
						return result.Data, nil
					}
					return nil, errors.New(result.Error)
				}
				// If not our result, put it back for another waiting task
				go func(r *TaskResult) {
					m.resultChannel <- r
				}(result)
				
			case <-time.After(timeout):
				return nil, errors.New("task timeout")
			}
		}
	case <-time.After(5 * time.Second):
		return nil, errors.New("failed to queue task")
	}
}

func (m *Manager) GetActiveWorkerCount() int {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return len(m.workers)
}

func (m *Manager) GetWorkerStatuses() []map[string]interface{} {
	m.mu.RLock()
	defer m.mu.RUnlock()
	
	statuses := make([]map[string]interface{}, 0, len(m.workers))
	for _, w := range m.workers {
		statuses = append(statuses, w.GetStatus())
	}
	return statuses
}

func (m *Manager) Shutdown() {
	log.Println("Shutting down worker manager...")
	close(m.shutdown)
	
	m.mu.Lock()
	defer m.mu.Unlock()
	
	for _, w := range m.workers {
		w.Stop()
	}
	
	m.workers = nil
}