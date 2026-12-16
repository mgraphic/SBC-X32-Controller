# Docker Network Management Commands

## Checking Network Status

### View the network

```bash
docker network ls
docker network inspect sbc-x32-controller_app-network
```

### Check which containers are on the network

```bash
docker compose ps
```

## Testing Connectivity

### Test from frontend to backend

```bash
docker exec sbc-x32-controller-frontend-1 curl http://backend:3000/api/health
```

### Test from backend to frontend

```bash
docker exec sbc-x32-controller-backend-1 curl http://frontend/
```

### Ping between services

```bash
docker exec sbc-x32-controller-frontend-1 ping -c 3 backend
docker exec sbc-x32-controller-backend-1 ping -c 3 frontend
```

## Container Inspection

### View nginx configuration

```bash
docker exec sbc-x32-controller-frontend-1 cat /etc/nginx/conf.d/default.conf
```

### View backend logs

```bash
docker compose logs backend -f
```

### View frontend logs

```bash
docker compose logs frontend -f
```

## Network Restart

### Restart all services (preserves network)

```bash
docker compose restart
```

### Complete rebuild with new network

```bash
docker compose down
docker compose up -d --build
```

## Accessing Services

### From host machine

- Frontend UI: `http://localhost:8080`
- Backend API: `http://localhost:3000/api/health`

### From within containers

- Frontend: `http://frontend` (nginx on port 80)
- Backend: `http://backend:3000` (Node.js)

### From external machines on the network

- Frontend UI: `http://SERVER-IP:8080`
- Backend API: `http://SERVER-IP:3000/api/health`

## Troubleshooting

### Services not communicating?

1. Check network connectivity: `docker network inspect sbc-x32-controller_app-network`
2. Verify service names in docker-compose.yml match proxy config
3. Check nginx config for correct backend URL
4. Review container logs: `docker compose logs`

### DNS not resolving?

- Restart containers: `docker compose down && docker compose up -d`
- Ensure all services have `networks: - app-network`

### Port already in use?

```bash
# Find what's using port 3000
lsof -i :3000

# Kill the process
kill -9 <PID>

# Or change the port in docker-compose.yml
# ports: ["3001:3000"]
```
