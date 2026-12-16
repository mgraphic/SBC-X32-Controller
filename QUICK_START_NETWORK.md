# Quick Start: Docker Network Configuration

## What Changed?

Your `docker-compose.yml` now includes:

- ✅ Explicit bridge network (`app-network`) for container communication
- ✅ Exposed backend port (3000) for external access
- ✅ All services connected to the network

## Deploy Now

```bash
cd /Users/mgraphic/Documents/REPOS/SBC-X32-Controller
./scripts/deploy.sh
```

## Access Your Application

| Service      | URL                                | Notes                     |
| ------------ | ---------------------------------- | ------------------------- |
| Frontend UI  | `http://localhost:8080`            | Main application          |
| Backend API  | `http://localhost:3000`            | Direct API access         |
| Health Check | `http://localhost:3000/api/health` | Verify backend is running |

## Verify It Works

### From your machine

```bash
# Check containers are running
docker compose ps

# Test backend is accessible
curl http://localhost:3000/api/health

# Test frontend to backend communication
docker exec sbc-x32-controller-frontend-1 curl http://backend:3000/api/health
```

### From another machine on the network

```bash
# Replace YOUR-MACHINE-IP with your host's IP
curl http://YOUR-MACHINE-IP:8080
curl http://YOUR-MACHINE-IP:3000/api/health
```

## Network Status

```bash
# View the network
docker network ls | grep sbc-x32
docker network inspect sbc-x32-controller_app-network

# View all containers
docker compose ps
```

## Troubleshooting

| Problem                      | Solution                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| Containers not communicating | Restart: `docker compose down && docker compose up -d`                                |
| Port 3000 already in use     | Kill the process: `lsof -i :3000 \| grep LISTEN \| awk '{print $2}' \| xargs kill -9` |
| DNS not resolving            | Ensure `networks: - app-network` in docker-compose.yml                                |
| Backend not responding       | Check logs: `docker compose logs backend`                                             |

## Files Changed

- **docker-compose.yml** - Added network configuration

## Documentation

For more details, see:

- [DOCKER_NETWORK_SETUP.md](./DOCKER_NETWORK_SETUP.md) - Full setup guide
- [NETWORK_CHANGES.md](./NETWORK_CHANGES.md) - What changed and why
- [NETWORK_COMMANDS.md](./NETWORK_COMMANDS.md) - Useful Docker commands
- [NETWORK_DIAGRAM.txt](./NETWORK_DIAGRAM.txt) - Architecture diagram

## Key Points

🔗 **Service Names as DNS**

- Within the network, use service names: `http://backend:3000`
- DNS resolves automatically to container IPs

🌐 **Port Mapping**

- Host:8080 → Frontend:80
- Host:3000 → Backend:3000
- Host:10023/UDP → Mock:10023

🔄 **Communication Paths**

- Browser → Host:8080 → Nginx → Backend:3000
- Containers → Service Name DNS (e.g., `http://backend:3000`)

✨ **Benefits**

- Explicit network isolation
- Service discovery by name
- Easier debugging and monitoring
- Ready to scale with more services
