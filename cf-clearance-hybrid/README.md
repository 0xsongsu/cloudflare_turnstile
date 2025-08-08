# CF Clearance Hybrid System

高性能混合架构的Cloudflare绕过系统，使用Go协调器管理多个Node.js工作进程。

## 架构特点

- **Go协调器**：高效的请求分发和进程管理
- **Node.js工作进程**：保留原始Puppeteer功能
- **高并发**：支持50-80个并发请求
- **内存优化**：每个工作进程独立内存空间，自动重启
- **实时监控**：WebSocket实时数据推送
- **优先级队列**：支持请求优先级管理
- **自动扩缩容**：根据负载动态调整工作进程数

## 系统要求

- macOS M1 (8GB RAM)
- Go 1.21+
- Node.js 18+
- Chrome/Chromium

## 快速开始

### 1. 安装

```bash
# 进入项目目录
cd cf-clearance-hybrid

# 安装依赖
./start.sh
```

### 2. 配置

编辑 `orchestrator/config.yaml`：

```yaml
worker:
  min_workers: 4        # 最少工作进程数
  max_workers: 12       # 最多工作进程数
  browsers_per_worker: 5 # 每个进程的浏览器数
```

### 3. 启动服务

```bash
./start.sh
```

服务将在 http://localhost:3000 启动

### 4. 监控面板

访问 http://localhost:3000/monitor 查看实时监控

## API使用

### 基础请求

```bash
# Turnstile求解
curl -X POST http://localhost:3000/ \
  -H "Content-Type: application/json" \
  -d '{
    "type": "cftoken",
    "websiteUrl": "https://example.com",
    "websiteKey": "0x4AAAA...",
    "priority": "normal"
  }'

# WAF Session
curl -X POST http://localhost:3000/ \
  -H "Content-Type: application/json" \
  -d '{
    "type": "cf5s",
    "websiteUrl": "https://example.com"
  }'
```

### 响应格式

```json
{
  "success": true,
  "data": {
    "token": "...",
    "timestamp": "2024-01-01T00:00:00Z"
  }
}
```

## 监控API

```bash
# 健康检查
curl http://localhost:3000/health

# 工作进程状态
curl http://localhost:3000/api/workers

# 队列状态
curl http://localhost:3000/api/queue

# 性能指标
curl http://localhost:3000/api/performance
```

## 测试

```bash
python3 test.py
```

## 性能优化

### 内存管理
- 每个工作进程限制450MB
- 达到400MB时自动重启
- Go协调器仅占用~50MB

### 并发能力
- 默认配置：4-12个工作进程
- 每进程5个浏览器
- 总计：20-60个并发请求
- 峰值可达80个并发

### 自动扩缩容
- CPU使用率>70%时增加工作进程
- CPU使用率<30%时减少工作进程
- 30秒检查间隔
- 60秒冷却期

## 故障处理

### 工作进程崩溃
- 自动检测并重启
- 请求自动迁移到其他进程
- 不影响其他请求

### 内存泄漏
- 自动监控内存使用
- 超过阈值自动重启
- 优雅关闭，不丢失请求

### 浏览器断开
- 自动重连
- 3秒重试间隔
- 保持服务可用性

## 日志

- Go协调器日志：`orchestrator/orchestrator.log`
- 工作进程日志：通过协调器统一输出
- 日志级别：info/warn/error

## 部署建议

### 生产环境
1. 使用systemd管理服务
2. 配置日志轮转
3. 设置监控告警
4. 使用反向代理（nginx）

### Docker部署
```dockerfile
# 即将支持
docker-compose up -d
```

## 技术栈

- **Go**: Gin框架、Gorilla WebSocket
- **Node.js**: Puppeteer-real-browser
- **监控**: WebSocket实时推送
- **队列**: 优先级堆实现

## 许可证

MIT