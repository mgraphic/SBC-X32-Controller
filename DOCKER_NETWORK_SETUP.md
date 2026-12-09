# Docker Compose Network Configuration

## Changes Made

The docker-compose.yml has been updated to properly support cross-network communication between containers.

### Key Changes:

1. **Added Explicit Bridge Network (`app-network`)**
    - Creates a custom bridge network that all services join
    - Enables service-to-service DNS resolution using container names
    - Better isolation and control compared to the default bridge network

2. **Exposed Backend Port**
    - Backend service now exposes port 3000 on the host
    - Allows direct access to backend API if needed: `http://localhost:3000`
    - Internal communication still uses the service name: `http://backend:3000`

3. **All Services Connected to Network**
    - `frontend` - runs nginx reverse proxy
    - `backend` - runs Node.js API server
    - `mock` - UDP mock X32 console (when using `--profile mock`)

## How It Works

```
┌─────────────────────────────────────────────┐
│          Docker Bridge Network              │
│           (app-network)                     │
├─────────────────────────────────────────────┤
│                                             │
│  ┌──────────────┐    ┌────────────────┐     │
│  │  frontend    │───→│    backend     │     │
│  │  (nginx:80)  │    │   (node:3000)  │     │
│  └──────────────┘    └────────────────┘     │
│        │                                    │
│        │  Port Mapping                      │
│        ↓                                    │
│    Host:8080 ──────→ Container:80           │
│                                             │
└─────────────────────────────────────────────┘

Host Network (External)
  ↓
  Port 8080 (UI)
  Port 3000 (API - optional direct access)
  Port 10023 UDP (Mock X32)
```

## Networking Details

### Internal Service Discovery

- Frontend (nginx) → Backend: `http://backend:3000`
- DNS automatically resolves service names to container IPs
- No hardcoded IPs needed

### External Access

- Frontend UI: `http://SERVER-IP:8080`
- Backend API (direct): `http://SERVER-IP:3000` (optional)
- Mock X32 UDP: `SERVER-IP:10023/udp`

## Deployment

No changes needed to the deployment script. Simply run:

```bash
./scripts/deploy.sh
```

The network will be created automatically on first run.

## Troubleshooting

### Containers can't communicate

1. Verify containers are on the same network:

    ```bash
    docker network inspect sbc-x32-controller_app-network
    ```

2. Check container connectivity:

    ```bash
    docker exec backend ping frontend
    docker exec frontend ping backend
    ```

3. Verify nginx proxy configuration is correct:
    ```bash
    docker exec frontend cat /etc/nginx/conf.d/default.conf
    ```

### DNS resolution fails

- Ensure `network: app-network` is set for all services
- Restart containers: `docker compose down && docker compose up -d`

### Port conflicts

- If port 3000 is already in use on the host, modify `docker-compose.yml`:
    ```yaml
    backend:
        ports: ['3001:3000'] # Map to 3001 instead
    ```
