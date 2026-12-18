# SBC X32 Controller

A browser-based controller for selected X32 mixer faders and mutes. Run it on a Mac or Windows computer with Docker Desktop, then open it from a browser on the same network.

> **Before using a live console:** Test on a non-live mixer first. Starting the app does not intentionally change audio levels, but moving a fader or pressing mute sends a command to the mixer.

## What the app looks like

The mixer view shows the controls you have assigned:

![Mixer view showing Lobby and Cry Room matrices, Overflow bus, and a muted Overflow Mic on channel 32 with signal](docs/screenshots/mixer.png)

Use **Settings** to log in and configure the mixer:

![Settings login above the Lobby, Cry Room, Overflow, and muted Overflow Mic faders](docs/screenshots/settings.png)

After logging in, configure the mixer connection and assigned controls:

![Configuration form showing the Cry Room matrix with a −10 dB maximum alongside the other example controls](docs/screenshots/configuration.png)

These screenshots use simulated mixer data and an example address. A new installation starts with no assigned controls.

Drag a fader with a mouse or touch, or scroll over it with a mouse wheel or trackpad to adjust its level.

Each fader has a live signal meter, scaled from −60 to 0 dBFS: green below −18 dBFS, yellow up to −6 dBFS, and red above that. Input and aux meters are pre-fader and pre-mute; bus, matrix and main meters show the mix bus meter levels. The stereo main meter shows the higher of left and right. An empty meter can indicate silence or unavailable metering.

## What you need

- A Mac or Windows computer on a network that can reach the mixer.
- The mixer's IPv4 address and UDP port (usually `10023`).
- Docker Desktop and Git, installed as described below.
- A web browser. Other devices can use the app if they can reach the computer running Docker.

> **Security:** The app uses plain HTTP by default, so passwords and traffic are not encrypted. Use it only on a trusted, isolated network for testing; do not expose it to the internet. Use a trusted HTTPS reverse proxy to protect credentials and enable service worker caching.

## 1. Install the prerequisites

Choose the section for your computer. You do not need to install Node.js locally; Docker builds the app.

### Mac

1. Download and install [Docker Desktop for Mac](https://docs.docker.com/desktop/setup/install/mac-install/). Open Docker Desktop and wait for it to finish starting.
2. Open **Terminal** and check the tools:

    ```bash
    git --version
    docker compose version
    ```

    If macOS prompts you to install developer command-line tools for Git, follow the prompt.

### Windows

These instructions use Ubuntu in Windows Subsystem for Linux (WSL), because the deployment script requires Bash. Run the Linux commands in the **Ubuntu** terminal, not PowerShell.

1. Open **PowerShell as administrator** and install WSL and Ubuntu:

    ```powershell
    wsl --install -d Ubuntu
    ```

    Restart if prompted, then open **Ubuntu** from the Start menu and finish creating its Linux username and password. See [Microsoft's WSL installation guide](https://learn.microsoft.com/en-us/windows/wsl/install) if needed.

2. Download and install [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/). Start it, enable the WSL 2 engine, and enable integration for Ubuntu under **Settings > Resources > WSL Integration**. See [Docker's WSL integration guide](https://docs.docker.com/desktop/features/wsl/).
3. In the **Ubuntu** terminal, install Git:

    ```bash
    sudo apt update
    sudo apt install -y git
    ```

4. Check the tools in Ubuntu:

    ```bash
    git --version
    docker compose version
    ```

    If the Docker command fails, make sure Docker Desktop is running and Ubuntu integration is enabled.

## 2. Download and start the app

Use Terminal on Mac or the Ubuntu terminal on Windows:

```bash
git clone https://github.com/mgraphic/SBC-X32-Controller.git
cd SBC-X32-Controller
bash scripts/deploy.sh
```

On Windows, run these commands from your Ubuntu home directory (for example, run `cd ~` first) so the project and its secrets stay in the Linux filesystem.

The deployment script explains each step and uses color in supported terminals. Set `NO_COLOR=1` to disable color.

The first run asks for an admin password and confirmation. Choose a strong password of 4 to 256 characters; typing is hidden. The script offers `0000` if the first entry is left blank, but **do not use that default**. It then builds a Docker image and uses `@mgraphic/cipher-token` inside a temporary container to generate an authentication secret before starting the app. The initial build may take several minutes.

The script also asks separately for the mixer header, browser title, app name and home-screen name. Press Enter at any prompt to keep its original default; the default iOS home-screen title remains `X32 Controller`. These choices are saved in the Git-ignored `frontend/branding.local` file and reused for subsequent Docker builds. Existing installations are prompted once when they first run the updated script. To change the names later, remove that file and run the script again; back it up if you want to preserve your choices.

The script keeps existing secrets on later runs and will not ask for a new password. Keep the `.secrets/` and `data/` directories private and back them up securely; `.secrets/admin-password` contains the bootstrap password in plaintext.

To update an installation, run `git pull` followed by `bash scripts/deploy.sh`. After a new Git revision, the script stops the backend and removes the old admin token; the backend regenerates it at startup using the existing bootstrap password. The first run of this updated script also regenerates an existing token. Do not remove the bootstrap password.

If upgrading from a version that stored data only inside the backend container, copy it before recreating the container. Stop the backend first, and back up any existing host `data/` files before copying, since files with the same names will be overwritten:

```bash
docker compose stop backend
mkdir -p data
docker compose cp backend:/app/data/. ./data/
docker compose up -d --build
```

The host `data/` directory is ignored by Git and persists independently of the containers.

## 3. Find the computer's network IP address

The **computer's IP** is for opening the app from another device. It is different from the **mixer's IP**, which you enter in Settings. Look for an IPv4 address such as `192.168.1.25` on the network connected to the mixer and your browser device; do not use `127.0.0.1` for access from another device.

For a stable bookmark, give the host computer a consistent IP address. A DHCP reservation on the router is usually the simplest option; alternatively, configure a static IP on the computer that does not conflict with the DHCP pool or another device. Ask your network administrator for the correct address, subnet, gateway and DNS settings. The host and mixer need different IP addresses.

### Mac

Open **System Settings > Network**, select the active Wi-Fi or Ethernet connection, and look for its IP address in the connection details. Alternatively, in Terminal:

```bash
ipconfig getifaddr en0
```

If that prints nothing or the wrong address, use System Settings to check the active interface.

### Windows

Open **PowerShell** or **Command Prompt** and run:

```powershell
ipconfig
```

Find **IPv4 Address** under the active Wi-Fi or Ethernet adapter. Use the Windows address, not the address of a WSL, Docker, VPN, or disconnected adapter.

## 4. Open and configure the controller

1. On the computer running Docker, open [http://localhost:8080](http://localhost:8080). From another device on the same network, open `http://COMPUTER-IP:8080`, replacing `COMPUTER-IP` with the address found above.
2. Select **Settings**, enter the admin password you chose during deployment, and select **Login**.
3. Enter the **mixer's IPv4 address** in **Mixer IPv4** and its UDP port in **Port**. Find the mixer address in the mixer's network settings; do not use the computer's address unless you are using a mock on that address.
4. Select a control from the list and choose **Add**. Give it a display name, set its maximum level and lock option if needed, and repeat for other controls. Use the arrows to reorder them.
5. Select **Save configuration**. The app tests the connection after saving, not before. Once connected, select **Refresh labels / reload saved settings** to fetch mixer labels.
6. Confirm the status shows **Connected** before testing faders and mute. Refreshing settings reloads the saved configuration, so save changes first.

If another device cannot open the app, check that it is on the same network, the computer's firewall permits TCP port `8080`, and Docker Desktop is running. The backend also publishes TCP port `3000`; restrict access to trusted devices.

### Save the app on a phone or tablet

On the mobile device, first open `http://COMPUTER-IP:8080` using the computer's network IP from step 3. Do not use `localhost`, which refers to the mobile device itself.

**iPad or iPhone:** In Safari, tap **Share > Add to Home Screen**, then tap **Add**. If available, enable **Open as Web App** to launch without the browser controls. If you already added a shortcut before updating, delete it and add it again. The **Open as Web App** option may not appear on older iOS or iPadOS versions.

**Android phone or tablet:** In Chrome, tap the three-dot menu, then **Add to home screen > Create shortcut**. Choose a name and tap **Add**, following any device prompts. Menu names can vary by browser and version; see [Chrome's shortcut instructions](https://support.google.com/chrome/answer/15085120?co=GENIE.Platform%3DAndroid). Other mobile browsers may offer a similar home-screen option or a regular bookmark in their menu.

Open the saved icon to return to the controller. A shortcut may open in the browser rather than as a standalone app. The computer must be running the controller and reachable at the saved address; if its IP changes, update the shortcut.

The app enables its service worker only over HTTPS, so offline caching is unavailable over the default HTTP connection. Home-screen and standalone behavior varies by device, browser, and connection security.

The Angular frontend targets iPadOS 17 and later. A browser warning appears if the app cannot start or if it identifies an older iOS version; some browsers do not expose their exact version.

On iPadOS 16 and later, page and fader-strip overscroll are suppressed while normal scrolling remains available. Older iPadOS versions may still show the elastic scroll effect.

## Run the backend locally for development

From the repository root:

```bash
cd backend
npm ci
npm start
```

`npm start` creates missing authentication files in `.secrets/`, builds the backend, then runs the API on port `3000` and the mock mixer on UDP port `10023`. A new `.secrets/admin-password` defaults to `0000`, which is insecure and should be used only for isolated testing. To use a strong password instead, create that file before starting. Existing files are preserved. Keep `.secrets/` and `data/` private and backed up. If an admin token already exists, restore any missing secret files rather than generating replacements.

Set `AUTH_SECRET_FILE` and `ADMIN_PASSWORD_FILE` before starting to use different paths. Nodemon rebuilds and restarts the backend when its TypeScript source changes.

Local development shares the mixer configuration with Docker but stores its admin verifier separately in `data/admin.local.token`, leaving Docker's `data/admin.token` unchanged. The local token is created from the existing bootstrap password. Package changes can invalidate either token; stop the corresponding backend and regenerate only its token using the bootstrap password.

`npm run build` type-checks and compiles the backend, then minifies its JavaScript output. Runtime dependencies remain separate.

For repository-wide linting, run `npm ci` followed by `npm run lint` from the repository root. ESLint applies its recommended JavaScript and TypeScript rules alongside the project's spacing rules. `npm run format:check` also checks Prettier formatting.

To run all tests, install dependencies with `npm ci` in the root, `backend` and `frontend` directories, then run `npm test` from the repository root. The test command builds the backend first.

## Customize the app

The mixer controls and their display names can be changed in **Settings** without editing code; save the configuration when finished. To change the app's names, rerun the installation prompts as described above. For other appearance changes, edit the following files in your local repository:

| What to customize                                      | Where to edit                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mixer header, browser title, app and home-screen names | The deployment prompts configure these in `frontend/branding.local`. The home-screen name also sets the iOS web-app title when customized. Browsers may use different fields or allow a name to be entered when creating a shortcut.                                                                                                                |
| Home-screen icons                                      | Replace [apple-touch-icon.png](frontend/src/apple-touch-icon.png) and/or [icon.svg](frontend/src/icon.svg). Keep the PNG at 192 × 192 pixels and update the manifest if you change icon filenames or sizes.                                                                                                                                         |
| Colors and styling                                     | Edit page and common control styles in [styles.css](frontend/src/styles.css), mixer-specific styles in [controller.component.css](frontend/src/components/controller.component.css), and settings styles in [admin.component.css](frontend/src/components/admin.component.css). Browser theme colors are also set in `index.html` and the manifest. |

For example, to change the page background, edit the `body` rule in `styles.css`:

```css
body {
    background: #15191f;
}
```

Replace the color with your chosen value, keeping the other existing `body` properties. Check text contrast and keep mute and meter states easy to distinguish.

After saving changes, rebuild the frontend from the project directory:

```bash
docker compose up -d --build --no-deps frontend
```

This briefly interrupts connected browser sessions. Reload the page after the container starts; if the old appearance remains, hard-refresh or close and reopen the app. HTTPS service-worker caching can delay updates, and existing home-screen shortcuts may need to be removed and added again to pick up a new name or icon.

## Optional: test with a mock mixer

The mock is a basic simulator, not a complete X32. After the initial deployment, run this from the project directory:

```bash
docker compose --profile mock up -d --build
docker inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$(docker compose ps -q mock)"
```

Enter the printed **container IPv4 address** and port `10023` in Settings, then save. This changes the saved mixer endpoint; restore the real mixer's address and save again before using it. The mock publishes UDP port `10023` on the host, so that port must be available.

The mock generates fluctuating simulated signal levels; bus, matrix and main meters respond to their fader and mute controls. It does not generate audio.

## Managing the app

Run these commands from the project directory in Terminal or Ubuntu:

| Task                         | Command                                |
| ---------------------------- | -------------------------------------- |
| Check container status       | `docker compose ps`                    |
| View logs                    | `docker compose logs --tail=100`       |
| Stop the app                 | `docker compose down`                  |
| Start again                  | `docker compose up -d`                 |
| Rebuild after source changes | `docker compose up -d --build`         |
| Rebuild only the backend     | `docker compose up -d --build backend` |

Stopping the app does not remove its configuration or secrets. If startup fails, check that Docker Desktop is running, ports `8080` and `3000` are available, and inspect the logs. If the mixer remains disconnected, check its IP and port, network reachability and UDP firewall rules; Docker Desktop networking can differ from a native Linux Docker host.

### Starting after a host restart

In Docker Desktop, enable **Settings > General > Start Docker Desktop when you sign in to your computer**. The frontend and backend use Docker's `unless-stopped` restart policy, so existing containers normally restart when Docker starts unless they were explicitly stopped. If you removed them with `docker compose down`, start them again with `docker compose up -d`.

Docker Desktop's setting starts it **after user sign-in**, not necessarily at boot before anyone signs in. Plan for a secure host sign-in and network connection after a reboot; do not assume unattended startup. Test a host restart, wait for Docker and the network, then check `docker compose ps`, open the controller from a tablet, and confirm the mixer is connected before use. See [Docker Desktop settings](https://docs.docker.com/desktop/settings-and-maintenance/settings/).

Backend and frontend TypeScript contracts shared across the API and socket connection live in `shared/models.d.ts`. Docker builds use the repository root as their context so both projects can access these types.

## Important limitations

- HTTP is for isolated testing only. No external network exposure is recommended.
- Authentication stores an encrypted salted scrypt verifier in `data/admin.token`. Changes to `backend/package.json` or the deployment secret invalidate it. The deployment script regenerates it after a Git update; for other changes, stop the backend and remove `data/admin.token` to regenerate it from the bootstrap password at startup.
- The fader is a native range control with approximate ticks and unity snap. Controls are reordered with arrows, not drag-and-drop.
- UDP delivery is not guaranteed. Periodic queries reconcile state, but commands are not confirmed by console acknowledgments. No offline commands are intentionally queued.
- Maximum levels constrain app commands only, not physical console moves. Test mute, reconnect, labels, multiple browsers, and maximum/lock behavior before live use.
- Hardware and deployment behavior must be verified in your own environment; the mock does not simulate every firmware behavior.

## License

This project is licensed under the [MIT License](LICENSE).
