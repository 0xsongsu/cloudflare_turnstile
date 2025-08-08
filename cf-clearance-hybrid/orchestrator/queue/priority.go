package queue

import (
	"cf-orchestrator/worker"
	"container/heap"
	"sync"
	"time"
)

type PriorityQueue struct {
	items      []*QueueItem
	capacity   int
	priorities map[string]int
	mu         sync.RWMutex
	stats      *QueueStats
}

type QueueItem struct {
	Task     *worker.Task
	Priority int
	Index    int
}

type QueueStats struct {
	TotalEnqueued   int64
	TotalDequeued   int64
	TotalDropped    int64
	CurrentSize     int
	AverageWaitTime time.Duration
	mu              sync.RWMutex
}

func NewPriorityQueue(capacity int, priorities map[string]int) *PriorityQueue {
	pq := &PriorityQueue{
		items:      make([]*QueueItem, 0),
		capacity:   capacity,
		priorities: priorities,
		stats:      &QueueStats{},
	}
	heap.Init(pq)
	return pq
}

// Heap interface implementation
func (pq *PriorityQueue) Len() int {
	return len(pq.items)
}

func (pq *PriorityQueue) Less(i, j int) bool {
	// Lower priority value means higher priority
	if pq.items[i].Priority != pq.items[j].Priority {
		return pq.items[i].Priority < pq.items[j].Priority
	}
	// If same priority, use FIFO
	return pq.items[i].Task.CreatedAt.Before(pq.items[j].Task.CreatedAt)
}

func (pq *PriorityQueue) Swap(i, j int) {
	pq.items[i], pq.items[j] = pq.items[j], pq.items[i]
	pq.items[i].Index = i
	pq.items[j].Index = j
}

func (pq *PriorityQueue) Push(x interface{}) {
	item := x.(*QueueItem)
	item.Index = len(pq.items)
	pq.items = append(pq.items, item)
}

func (pq *PriorityQueue) Pop() interface{} {
	old := pq.items
	n := len(old)
	item := old[n-1]
	item.Index = -1
	pq.items = old[0 : n-1]
	return item
}

// Public methods
func (pq *PriorityQueue) Enqueue(task *worker.Task) bool {
	pq.mu.Lock()
	defer pq.mu.Unlock()
	
	if len(pq.items) >= pq.capacity {
		pq.stats.TotalDropped++
		return false
	}
	
	priority := pq.priorities[task.Priority]
	if priority == 0 {
		priority = pq.priorities["normal"]
	}
	
	item := &QueueItem{
		Task:     task,
		Priority: priority,
	}
	
	heap.Push(pq, item)
	
	pq.stats.mu.Lock()
	pq.stats.TotalEnqueued++
	pq.stats.CurrentSize = len(pq.items)
	pq.stats.mu.Unlock()
	
	return true
}

func (pq *PriorityQueue) Dequeue() *worker.Task {
	pq.mu.Lock()
	defer pq.mu.Unlock()
	
	if len(pq.items) == 0 {
		return nil
	}
	
	item := heap.Pop(pq).(*QueueItem)
	
	waitTime := time.Since(item.Task.CreatedAt)
	
	pq.stats.mu.Lock()
	pq.stats.TotalDequeued++
	pq.stats.CurrentSize = len(pq.items)
	// Update average wait time
	if pq.stats.TotalDequeued == 1 {
		pq.stats.AverageWaitTime = waitTime
	} else {
		pq.stats.AverageWaitTime = time.Duration(
			(int64(pq.stats.AverageWaitTime)*(pq.stats.TotalDequeued-1) + int64(waitTime)) / pq.stats.TotalDequeued,
		)
	}
	pq.stats.mu.Unlock()
	
	return item.Task
}

func (pq *PriorityQueue) Size() int {
	pq.mu.RLock()
	defer pq.mu.RUnlock()
	return len(pq.items)
}

func (pq *PriorityQueue) Capacity() int {
	return pq.capacity
}

func (pq *PriorityQueue) GetStats() map[string]interface{} {
	pq.stats.mu.RLock()
	defer pq.stats.mu.RUnlock()
	
	return map[string]interface{}{
		"total_enqueued":    pq.stats.TotalEnqueued,
		"total_dequeued":    pq.stats.TotalDequeued,
		"total_dropped":     pq.stats.TotalDropped,
		"current_size":      pq.stats.CurrentSize,
		"average_wait_time": pq.stats.AverageWaitTime.Seconds(),
		"utilization":       float64(pq.stats.CurrentSize) / float64(pq.capacity) * 100,
	}
}

func (pq *PriorityQueue) Clear() {
	pq.mu.Lock()
	defer pq.mu.Unlock()
	
	pq.items = make([]*QueueItem, 0)
	heap.Init(pq)
	
	pq.stats.mu.Lock()
	pq.stats.CurrentSize = 0
	pq.stats.mu.Unlock()
}

func (pq *PriorityQueue) GetItems() []*worker.Task {
	pq.mu.RLock()
	defer pq.mu.RUnlock()
	
	tasks := make([]*worker.Task, 0, len(pq.items))
	for _, item := range pq.items {
		tasks = append(tasks, item.Task)
	}
	return tasks
}