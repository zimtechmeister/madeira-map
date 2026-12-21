<img src="assets/icon.svg" width="56" height="56" alt="Madeira Trails">

# Madeira Trails

An interactive hiking map and trail planner for Madeira, built to self-host cleanly on **NixOS** behind **Pangolin**.

## Features

- **Interactive Map of Madeira**: All **39 official IFCN classified PR trails** (`PR 1` – `PR 28`) plus **18 curated iconic classics & hidden gems** (Vereda do Larano / Boca do Risco, Caldeirão do Inferno, Achadas da Cruz, Penha d'Águia, Levada da Ribeira da Janela, Eira do Serrado, Chão da Ribeira, Ponta do Pargo & Garganta Funda, Levada Nova & Moinho, Lido Promenade, and more — **57 hikes total**), with 4 switchable map layers (Topographic, Satellite, Streets, Dark).
- **Live Official Trail Status (IFCN)**: Automatically scrapes and caches official **Open / Restricted / Closed** statuses and trail advisories directly from [IFCN Madeira](https://ifcn.madeira.gov.pt/atividades-de-natureza/percursos-pedestres-recomendados/percursos-pedestres-recomendados.html), with one-click manual refresh and direct links to the €3 Simplifica trail fee portal.
- **Car & Bus Travel Times from Any Predefined Spot**:
  - Defaults to **Pestana Miramar (Funchal)** (`32.6417, -16.9249`), configurable server-wide via NixOS config (or env vars), or switchable in-app across 11 Madeira presets, custom coordinates, or by **clicking anywhere on the map** to drop your home base pin.
  - **By Car**: Real road-network driving durations, distances, and live map route polylines via OSRM, plus parking & shuttle notes.
  - **By Bus**: Realistic Madeira public transit estimates (SIGA / Horários do Funchal / Rodoeste lines, shuttle details, walk times, and transfer guidance), plus direct Google Maps Car & Transit links.
- **Spectacularity & Difficulty Rankings**:
  - Every hike is ranked `1–10` for both **Spectacularity** and **Difficulty** (with stamina, exposure, and terrain breakdown).
  - Switch to the **Rankings** tab for a full sortable leaderboard & curated podiums (Top Open Spectacular, Best Reward vs. Effort, Toughest Mountain Challenges).

---

## Local Development

```bash
npm install
npm run dev
```

- Frontend dev server: `http://localhost:5173` (proxies `/api/*` to the Node backend)
- Backend API server: `http://127.0.0.1:3000`

### Production Build & Run

```bash
npm run build
HOST=127.0.0.1 PORT=3000 npm start
```

---

## Hosting on NixOS with Pangolin

This repository includes a complete `flake.nix` with a hardened systemd NixOS module (`services.madeira-map`).

### 1. Add the Flake to your NixOS Configuration

In your NixOS `flake.nix`:

```nix
{
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    madeira-map.url = "github:zimtechmeister/madeira-map";
  };

  outputs = { nixpkgs, madeira-map, ... }: {
    nixosConfigurations.your-server = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        madeira-map.nixosModules.default
        ./configuration.nix
      ];
    };
  };
}
```

In your `configuration.nix`:

```nix
{
  services.madeira-map = {
    enable = true;
    host = "127.0.0.1";        # Localhost only — Pangolin/Newt tunnels it safely
    port = 3000;
    openFirewall = false;      # No public firewall ports needed with Pangolin
    ifcnRefreshMinutes = 15;

    # Optional: Predefine your hotel/Airbnb/home base as the default starting spot
    defaultOrigin = {
      name = "Funchal Apartment";
      lat = 32.6468;
      lon = -16.9083;
    };
  };
}
```

Then rebuild NixOS:

```bash
sudo nixos-rebuild switch
systemctl status madeira-map
curl http://127.0.0.1:3000/api/health
```

### 2. Expose with Pangolin

Assuming your NixOS server is already connected to your Pangolin instance via **Newt** (or WireGuard):

1. Open your **Pangolin Dashboard** → **Resources** → **Add Resource**.
2. Choose **HTTPS Resource**, pick your site (your NixOS server), and set your subdomain (e.g. `madeira.yourdomain.com`).
3. Under **Targets**, add:
   - **Method**: `http`
   - **IP / Hostname**: `127.0.0.1` (or your host LAN/WireGuard IP if Newt runs on another node/container; if Newt runs in Docker, use `host.docker.internal` or set `host = "0.0.0.0"` in NixOS)
   - **Port**: `3000`
4. Enable **SSL** (automatic Let's Encrypt via Pangolin) and optionally enable Pangolin SSO / PIN / password protection if you want the map private.
5. Save — your Madeira hiking map is now live at `https://madeira.yourdomain.com`!

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Server bind address |
| `PORT` | `3000` | Server listen port |
| `IFCN_REFRESH_MINUTES` | `15` | Live IFCN trail status cache interval |
| `DEFAULT_ORIGIN_NAME` | `Funchal Center (Av. do Mar)` | Predefined starting spot label |
| `DEFAULT_ORIGIN_LAT` | `32.6468` | Predefined starting spot latitude |
| `DEFAULT_ORIGIN_LON` | `-16.9083` | Predefined starting spot longitude |
