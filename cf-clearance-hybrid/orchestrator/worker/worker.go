package worker

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"os/exec"
	"sync"
	"time"
)

type Worker struct {
	ID                string
	nodePath          string
	browsersPerWorker int
	process           *exec.Cmd
	stdin             io.WriteCloser
	stdout            io.ReadCloser
	scanner           *bufio.Scanner
	mu                sync.Mutex
	isRunning         bool
	lastHealthCheck   time.Time
	startTime         time.Time
	requestCount      int64
	errorCount        int64
	memoryUsage       int64
	responseChannel   map[string]chan *TaskResult
	responseMu        sync.RWMutex
}

type IPCMessage struct {
	Type string      `json:"type"`
	ID   string      `json:"id,omitempty"`
	Data interface{} `json:"data,omitempty"`
}

func NewWorker(id, nodePath string, browsersPerWorker int) *Worker {
	return &Worker{
		ID:                id,
		nodePath:          nodePath,
		browsersPerWorker: browsersPerWorker,
		responseChannel:   make(map[string]chan *TaskResult),
	}
}

func (w *Worker) Start() error {
	w.mu.Lock()
	
	if w.isRunning {
		w.mu.Unlock()
		return nil
	}
	
	// Start Node.js worker process
	w.process = exec.Command("node", "src/worker.js")
	w.process.Dir = w.nodePath
	w.process.Env = append(w.process.Env,
		fmt.Sprintf("WORKER_ID=%s", w.ID),
		fmt.Sprintf("BROWSER_LIMIT=%d", w.browsersPerWorker),
	)
	
	// Setup pipes
	stdin, err := w.process.StdinPipe()
	if err != nil {
		w.mu.Unlock()
		return err
	}
	w.stdin = stdin
	
	stdout, err := w.process.StdoutPipe()
	if err != nil {
		w.mu.Unlock()
		return err
	}
	w.stdout = stdout
	
	// Start process
	if err := w.process.Start(); err != nil {
		w.mu.Unlock()
		return err
	}
	
	w.scanner = bufio.NewScanner(w.stdout)
	w.isRunning = true
	w.lastHealthCheck = time.Now()
	w.startTime = time.Now()
	w.requestCount = 0
	w.errorCount = 0
	w.mu.Unlock()  // Unlock before sending message
	
	// Start message reader
	go w.readMessages()
	
	// Send initialization message
	initMsg := IPCMessage{
		Type: "init",
		Data: map[string]interface{}{
			"browserLimit": w.browsersPerWorker,
			"workerId":     w.ID,
		},
	}
	w.sendMessage(initMsg)
	
	log.Printf("Worker %s started (PID: %d)", w.ID, w.process.Process.Pid)
	return nil
}

func (w *Worker) Stop() error {
	w.mu.Lock()
	defer w.mu.Unlock()
	
	if !w.isRunning {
		return nil
	}
	
	// Send shutdown message
	shutdownMsg := IPCMessage{Type: "shutdown"}
	w.sendMessage(shutdownMsg)
	
	// Give worker time to cleanup
	time.Sleep(2 * time.Second)
	
	// Kill process if still running
	if w.process != nil && w.process.Process != nil {
		w.process.Process.Kill()
		w.process.Wait()
	}
	
	w.isRunning = false
	log.Printf("Worker %s stopped", w.ID)
	return nil
}

func (w *Worker) ProcessTask(task *Task) *TaskResult {
	if !w.isRunning {
		return &TaskResult{
			TaskID:  task.ID,
			Success: false,
			Error:   "worker not running",
		}
	}
	
	// Create response channel
	respChan := make(chan *TaskResult, 1)
	w.responseMu.Lock()
	w.responseChannel[task.ID] = respChan
	w.responseMu.Unlock()
	
	// Send task to worker
	msg := IPCMessage{
		Type: "task",
		ID:   task.ID,
		Data: map[string]interface{}{
			"mode":    task.Mode,
			"url":     task.URL,
			"siteKey": task.SiteKey,
			"proxy":   task.Proxy,
			"timeout": task.Timeout,
		},
	}
	
	if err := w.sendMessage(msg); err != nil {
		return &TaskResult{
			TaskID:  task.ID,
			Success: false,
			Error:   err.Error(),
		}
	}
	
	// Wait for response
	select {
	case result := <-respChan:
		w.requestCount++
		if !result.Success {
			w.errorCount++
		}
		return result
	case <-time.After(time.Duration(task.Timeout) * time.Millisecond):
		w.errorCount++
		return &TaskResult{
			TaskID:  task.ID,
			Success: false,
			Error:   "task timeout",
		}
	}
}

func (w *Worker) sendMessage(msg IPCMessage) error {
	w.mu.Lock()
	defer w.mu.Unlock()
	
	if w.stdin == nil {
		return fmt.Errorf("worker stdin not available")
	}
	
	data, err := json.Marshal(msg)
	if err != nil {
		return err
	}
	
	_, err = fmt.Fprintf(w.stdin, "%s\n", data)
	return err
}

func (w *Worker) readMessages() {
	for w.scanner.Scan() {
		line := w.scanner.Text()
		
		var msg IPCMessage
		if err := json.Unmarshal([]byte(line), &msg); err != nil {
			log.Printf("Failed to parse message from worker %s: %v", w.ID, err)
			continue
		}
		
		switch msg.Type {
		case "result":
			w.handleResult(msg)
		case "health":
			w.handleHealth(msg)
		case "log":
			w.handleLog(msg)
		case "memory":
			w.handleMemory(msg)
		case "restart_needed":
			log.Printf("Worker %s requested restart", w.ID)
			// Manager will handle restart in health check
		}
	}
	
	if err := w.scanner.Err(); err != nil {
		log.Printf("Worker %s scanner error: %v", w.ID, err)
	}
}

func (w *Worker) handleResult(msg IPCMessage) {
	w.responseMu.RLock()
	respChan, exists := w.responseChannel[msg.ID]
	w.responseMu.RUnlock()
	
	if !exists {
		log.Printf("No response channel for task %s", msg.ID)
		return
	}
	
	// Parse result
	data, ok := msg.Data.(map[string]interface{})
	if !ok {
		respChan <- &TaskResult{
			TaskID:  msg.ID,
			Success: false,
			Error:   "invalid result format",
		}
		return
	}
	
	success, _ := data["success"].(bool)
	result := &TaskResult{
		TaskID:  msg.ID,
		Success: success,
	}
	
	if success {
		result.Data = data["data"].(map[string]interface{})
	} else {
		result.Error, _ = data["error"].(string)
	}
	
	respChan <- result
	
	// Cleanup channel
	w.responseMu.Lock()
	delete(w.responseChannel, msg.ID)
	w.responseMu.Unlock()
}

func (w *Worker) handleHealth(msg IPCMessage) {
	w.lastHealthCheck = time.Now()
}

func (w *Worker) handleLog(msg IPCMessage) {
	data, _ := msg.Data.(map[string]interface{})
	level, _ := data["level"].(string)
	message, _ := data["message"].(string)
	log.Printf("[%s] %s: %s", w.ID, level, message)
}

func (w *Worker) handleMemory(msg IPCMessage) {
	data, _ := msg.Data.(map[string]interface{})
	usage, _ := data["usage"].(float64)
	w.memoryUsage = int64(usage)
}

func (w *Worker) IsHealthy() bool {
	if !w.isRunning {
		return false
	}
	
	// Check if last health check was recent
	return time.Since(w.lastHealthCheck) < 30*time.Second
}

func (w *Worker) GetStatus() map[string]interface{} {
	return map[string]interface{}{
		"id":            w.ID,
		"running":       w.isRunning,
		"healthy":       w.IsHealthy(),
		"request_count": int(w.requestCount),
		"errors":        w.errorCount,
		"memory_usage":  w.memoryUsage,
		"memory_mb":     w.memoryUsage / (1024 * 1024),
		"last_health":   w.lastHealthCheck.Format(time.RFC3339),
		"start_time":    w.startTime,
		"uptime":        time.Since(w.startTime).String(),
		"error_rate":    float64(w.errorCount) / float64(w.requestCount+1) * 100,
	}
}