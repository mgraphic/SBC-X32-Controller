# Docker Compose Network Configuration Changes

## Summary

Updated docker-compose.yml to enable proper cross-network communication between containers using an explicit bridge network.

## What Was Changed

### Before

```yaml
services:
    frontend:
        build: ./frontend
        ports: ['8080:80']
        depends_on: [backend]
    backend:
        build: ./backend
        volumes: ['./data:/data']
        # ... no ports exposed, no explicit network
    mock:
        build: ./backend
        # ... no network configuration
```

**Problems:**

- Containers used the default bridge network
- No explicit service discovery configuration
- Backend port 3000 not accessible from host

### After

```yaml
networks:
    app-network:
        driver: bridge

services:
    frontend:
        networks:
            - app-network
    backend:
        ports: ['3000:3000'] # NEW: Expose backend port
        networks:
            - app-network # NEW: Explicit network
    mock:
        networks:
            - app-network # NEW: Explicit network
```

**Benefits:**

- ✅ Explicit, named network (`app-network`)
- ✅ Service-to-service DNS resolution
- ✅ Backend accessible from host at `localhost:3000`
- ✅ Better network isolation and debugging
- ✅ Cleaner multi-network setup capability

## Network Architecture

```
Host Machine
├─ Port 8080 → frontend:80 (nginx reverse proxy)
├─ Port 3000 → backend:3000 (Node.js API)
└─ Port 10023/UDP → mock:10023 (OSC mock X32)

Inside Docker Bridge Network (app-network)
├─ frontend (nginx:80)
│  └─ Proxies /api/* → http://backend:3000
│  └─ Proxies /socket.io/* → http://backend:3000
├─ backend (Node.js:3000)
│  └─ Listens on :3000
└─ mock (Node.js:10023)
   └─ Listens on :10023/UDP
```

## Communication Paths

### Within Docker Network (Container to Container)

- Frontend to Backend: `http://backend:3000`
- Backend to Frontend: `http://frontend` (nginx on :80)
- DNS automatically resolves container names to IPs

### From Host Machine

- Access Frontend: `http://localhost:8080`
- Access Backend: `http://localhost:3000`
- These use the port mappings defined in docker-compose.yml

### From External Network

- Access Frontend: `http://SERVER-IP:8080`
- Access Backend: `http://SERVER-IP:3000`
- UDP Mock X32: `SERVER-IP:10023/udp`

## Files Modified

- **docker-compose.yml** - Added network configuration and backend port exposure

## Files Created (Documentation)

- **DOCKER_NETWORK_SETUP.md** - Detailed setup guide
- **NETWORK_COMMANDS.md** - Useful commands for network management
- **NETWORK_CHANGES.md** - This file

## Testing the Setup

1. **Deploy with updated config:**

    ```bash
    ./scripts/deploy.sh
    ```

2. **Verify containers are running:**

    ```bash
    docker compose ps
    ```

3. **Test frontend to backend communication:**

    ```bash
    docker exec sbc-x32-controller-frontend-1 curl http://backend:3000/api/health
    ```

4. **Access from host browser:**
    - Frontend: `http://localhost:8080`
    - Backend health: `http://localhost:3000/api/health`

## Backward Compatibility

✅ **No breaking changes**

- Existing nginx configuration still works (uses service name `backend`)
- Port mappings are additive
- All features function the same way
- Deployment script unchanged

## Notes

- The network is created automatically when containers start
- Network name: `sbc-x32-controller_app-network`
- Default bridge driver provides standard Docker networking
- Services can be accessed by container name within the network
- DNS resolution happens automatically via Docker's embedded DNS server
