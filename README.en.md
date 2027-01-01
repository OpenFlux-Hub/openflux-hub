<div align="center">
  <img src="docs/assets/readme-banner.png" alt="OpenFlux Hub — Open-source, modular peripheral hub for every gaming setup" width="100%" />

  <p>
    <a href="https://openflux.work/en/">Website</a> ·
    <a href="https://docs.openflux.work/">Docs</a> ·
    <a href="#screenshots">Screenshots</a> ·
    <a href="#key-features">Features</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#extension-ecosystem">Ecosystem</a> ·
    <a href="#download--install">Download</a> ·
    <a href="#community">Community</a> ·
    <a href="#support--sponsorship">Sponsor</a>
  </p>

  <p>
    <a href="https://github.com/OpenFlux-Hub/openflux-hub/releases/latest"><img src="https://img.shields.io/github/v/release/OpenFlux-Hub/openflux-hub?style=flat-square&color=111318&label=Release" height="20" alt="Latest Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-16a34a?style=flat-square" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Platform-Windows_10_%7C_11-475569?style=flat-square" height="20" alt="Windows 10 | 11" />
    <img src="https://img.shields.io/badge/Hardware-WebHID_%7C_NativeHID-0284c7?style=flat-square" height="20" alt="WebHID and NativeHID" />
    <a href="docs/extension-sdk/EXTENSION_SDK_V1.md"><img src="https://img.shields.io/badge/Extension_SDK-v1-0d9488?style=flat-square" height="20" alt="Extension SDK v1" /></a>
    <a href="https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI"><img src="https://img.shields.io/badge/QQ_Group-1131310645-12b7f5?style=flat-square" height="20" alt="QQ Group 1131310645" /></a>
  </p>

  <p>A lightweight, offline-first, open-source desktop hub for magnetic-switch keyboards and gaming peripherals. Device drivers and advanced features ship as sandboxed plugins — install only what you plug in, zero bloat, zero residue.</p>

  <p>
    <a href="README.md">简体中文</a> ·
    <a href="README.zh-TW.md">繁體中文</a> ·
    <strong>English</strong> ·
    <a href="README.ja.md">日本語</a>
  </p>

  <p>
    <img src="docs/assets/readme-hero-poster.png" alt="OpenFlux Hub UI Showcase (Extension Market / Hall-Effect Trigger / Multi-Brand RGB Sync)" width="100%" />
  </p>
</div>

> [!TIP]
> **Zero Built-in Drivers · Pure Modular Host**: OpenFlux Hub ships as a minimal, driver-free shell dedicated to the sandbox runtime, theming engine, signature verification, and host updates. Brand protocols and cross-brand features are delivered as independent `.afext` extensions — install on demand, enable or disable independently, and uninstall with zero leftovers.

---

## Screenshots

<table>
  <tr>
    <th width="50%">Home (Light Liquid Glass)</th>
    <th width="50%">Home (Dark Obsidian)</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-home-light.png" alt="OpenFlux Hub Light Liquid Glass Home" width="100%" />
      <p>Default Liquid Glass 2.0 optical theme with clean onboarding, mounted device overview, and global status dock.</p>
    </td>
    <td>
      <img src="docs/assets/v2-home-dark.png" alt="OpenFlux Hub Dark Obsidian Home" width="100%" />
      <p>Independent light/dark mode switching paired with live wallpapers for crisp low-light tuning.</p>
    </td>
  </tr>
  <tr>
    <th>Extension Market · One-Click Install</th>
    <th>Extension Manager · Hot Plug &amp; Toggle</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-ext-market.png" alt="OpenFlux Hub Extension Market" width="100%" />
      <p>Discover and install signed device and feature extensions with CDN mirror acceleration and integrity verification.</p>
    </td>
    <td>
      <img src="docs/assets/v2-ext-center.png" alt="OpenFlux Hub Extension Manager" width="100%" />
      <p>Enable, disable, uninstall, or sideload local `.afext` development packages from one place.</p>
    </td>
  </tr>
  <tr>
    <th>Multi-Brand RGB Sync (Light Canvas)</th>
    <th>Multi-Brand RGB Sync (Dark Studio)</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-rgb-sync-light.png" alt="Multi-Brand RGB Sync Light Canvas" width="100%" />
      <p>A layered infinite canvas for unifying lighting effects, screen sampling, and audio reactivity across brands.</p>
    </td>
    <td>
      <img src="docs/assets/v2-rgb-sync-dark.png" alt="Multi-Brand RGB Sync Dark Canvas" width="100%" />
      <p>Disabling the extension immediately releases hardware leases and capture streams with zero background overhead.</p>
    </td>
  </tr>
  <tr>
    <th>Device Extension · Magnetic Keyboard</th>
    <th>Device Extension · Wireless Mouse &amp; Dock</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-trigger-light.png" alt="Magnetic Keyboard Device Extension" width="100%" />
      <p>Unified semantic components and theme tokens power precision actuation and Rapid Trigger tuning.</p>
    </td>
    <td>
      <img src="docs/assets/v2-mouse-light.png" alt="Wireless Mouse and Charging Dock Extension" width="100%" />
      <p>Keyboards, mice, and companion docks mount in isolated workspaces and update independently.</p>
    </td>
  </tr>
</table>

---

## Key Features

| Feature | Description |
| :--- | :--- |
| **Zero-Driver Minimal Host** | Decouples the desktop host from brand-specific protocols; all hardware support loads dynamically as `.afext` packages |
| **Two-Tier Plugins &amp; Capability Bus** | Device extensions (`ext-*`) and feature extensions (`feat-*`) communicate over a typed Capability Bus with single-lease stream arbitration |
| **Strict Security &amp; Signing Gates** | Official extensions require `SHA-256 + Ed25519` signatures and pass all 6 `verify-ext` gates — no `.node` binaries, no firmware flashing |
| **Liquid Glass 2.0 &amp; Appearance Hub** | Optical squircle materials, automatic light/dark themes, and live/video wallpapers decoupled via `@openflux/ui-kit` |
| **WebHID / NativeHID Direct &amp; Honesty Policy** | No kernel drivers required; never fabricates battery levels or fake switches; strict `<=1200ms` timeout circuit breakers |
| **AI-Assisted Device Adapter Workflow** | Zero-install WebHID fingerprint probe and step-by-step AI adaptation docs streamline adding new peripherals |

---

## Architecture

OpenFlux Hub cleanly separates **hardware protocols**, **cross-brand features**, and the **desktop host runtime**:

```mermaid
flowchart LR
  HW["Peripherals (WebHID / NativeHID)"] <--> EXT["Device Extensions (ext-*)"]
  EXT <-->|"Register / Expose"| BUS["Capability Bus"]
  BUS <-->|"Single-Lease Arbitration"| FEAT["Feature Extensions (feat-*)"]

  subgraph HOST["OpenFlux Hub Minimal Host (Zero Built-in Drivers)"]
    UI["@openflux/ui-kit &amp; Theme Engine"]
    RT["af-ext:// Read-Only Sandbox &amp; Ed25519 Verification"]
  end

  EXT -.-> HOST
  FEAT -.-> HOST

  DIST["Distribution: GitHub Releases · Tencent CNB · Edge JSON Cache"] -->|"On-Demand .afext"| RT
```

**Security &amp; Hardware Integrity Guarantees:**
- **Signing &amp; 6 Static Gates**: Official packages enforce `SHA-256 + Ed25519` signature verification and must pass `verify-ext.mjs`.
- **Sandboxed Runtime Boundary**: SDK v1 forbids `.node` / `.exe` / `.dll` native binaries, firmware flashing, and factory calibration wipe commands.
- **No Fake Hardware State**: Wired-only devices never report simulated battery percentages, and unsupported controls are never rendered.
- **Fault Isolation**: Every extension slot is wrapped in its own `ErrorBoundary` so a single plugin failure never crashes the host.

---

## Extension Ecosystem

OpenFlux Hub uses a **core host + independent extension repositories** topology under the `OpenFlux-Hub` organization:

| Repository | Type | Purpose |
| :--- | :--- | :--- |
| [`openflux-hub`](https://github.com/OpenFlux-Hub/openflux-hub) | Core Host | Driver-free desktop shell, theme engine, `af-ext://` runtime, and Ed25519 verifier |
| [`extension-registry`](https://github.com/OpenFlux-Hub/extension-registry) | Market Index | Signed `registry.json` catalog and official `.afext` package distribution |
| [`ext-sparklink-keyboard`](https://github.com/OpenFlux-Hub/ext-sparklink-keyboard) | Device Extension | SparkLink-based magnetic-switch keyboard WebHID driver |
| [`ext-mchose-keyboard`](https://github.com/OpenFlux-Hub/ext-mchose-keyboard) | Device Extension | MCHOSE keyboard series WebHID driver |
| [`ext-mchose-mouse`](https://github.com/OpenFlux-Hub/ext-mchose-mouse) | Device Extension | MCHOSE wireless mouse and magnetic charging dock WebHID driver |
| [`feat-auto-switch`](https://github.com/OpenFlux-Hub/feat-auto-switch) | Feature Extension | Cross-brand automatic onboard profile switching by active foreground app |
| [`feat-gif-lighting`](https://github.com/OpenFlux-Hub/feat-gif-lighting) | Feature Extension | Cross-brand real-time GIF and image lighting streaming |
| [`feat-rgb-sync`](https://github.com/OpenFlux-Hub/feat-rgb-sync) | Feature Extension | Multi-brand RGB sync infinite canvas, screen capture, and WASAPI audio reactivity |

> Related guides: [Organization &amp; Community Publishing Guide](docs/COMMUNITY_ORG_GUIDE.md) · [Extension SDK v1](docs/extension-sdk/EXTENSION_SDK_V1.md) · [AI Device Adapter Guide](docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)

---

## Download &amp; Install

Desktop installers and release notes are published on **Releases**.

| Channel | Best For | Details |
| :--- | :--- | :--- |
| **[GitHub Releases (Latest)](https://github.com/OpenFlux-Hub/openflux-hub/releases/latest)** | Global | Official Windows installers and full release notes |
| **Mainland China Mirror (Tencent CNB)** | Mainland China | [CNB App Mirror](https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases) · [CNB Extensions Mirror](https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases) — Large binaries and `.afext` packages served via **Tencent Cloud CNB** |

### 1. Install the Desktop Host (Windows 10 / 11)

#### Option A: Setup Installer (Recommended)
1. Download the latest `OpenFlux-Hub_Setup_v*.exe` from [GitHub Releases](https://github.com/OpenFlux-Hub/openflux-hub/releases/latest) or the [CNB App Mirror](https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases).
2. Run the setup wizard and follow the prompts to finish installation.
3. Launch **OpenFlux Hub** to enter the driver-free host interface.

#### Option B: Portable Archive
1. Download the portable `.zip` archive from Releases (when provided).
2. Extract it to any writable folder (avoid `C:\Program Files\`).
3. Run `OpenFlux Hub.exe` directly — delete the folder to remove the app.

> [!NOTE]
> **Windows SmartScreen notice**: OpenFlux Hub is an independent open-source build without a commercial code-signing certificate yet. If Windows shows "Windows protected your PC", click **More info → Run anyway**. Every official release includes a `SHA-256` checksum for verification.

---

### 2. Install Extensions (`.afext`)

#### Option A: In-App Extension Market (Recommended)
1. Open **OpenFlux Hub** and navigate to **Extension Market** (or follow the prompt after plugging in a supported device).
2. Click **Install** on the desired device (`ext-*`) or feature (`feat-*`) extension.
3. The host downloads, verifies **`SHA-256 + Ed25519`**, and hot-loads the extension **without restarting**.

#### Option B: Offline Local Import
1. Download the `.afext` package from [extension-registry Releases](https://github.com/OpenFlux-Hub/extension-registry/releases) or the [CNB Extensions Mirror](https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases).
2. Open **Extension Manager**, click **Import Local Extension**, and pick the downloaded `.afext` file.

> [!TIP]
> **Zero Residue**: Every extension can be toggled or removed individually. Uninstalling or disabling a feature extension immediately frees hardware leases and capture streams. Unsigned local/third-party packages are clearly flagged — install only from trusted sources.

---

### 3. Updates &amp; Clean Uninstall

- **Decoupled Updates**: Host and `.afext` extensions update independently with **no silent background downloads**.
- **Clean Uninstall**: Remove the host via Windows **Settings → Apps → Installed apps** (or delete the portable folder); remove individual extensions anytime inside **Extension Manager**.

---

## Developer Guide

> For contributors, extension authors, and users building from source. Full documentation is available at [docs.openflux.work](https://docs.openflux.work/).

### Project Layout

```text
source/
  electron/            Electron main process, af-ext:// sandbox, Ed25519 verifier, IPC, and OpenRGB / MCP bridges
  src/                 React 19 + Tailwind CSS v4 UI, theme engine, UI-Kit, and Capability Bus
    modules/           Device protocols, feature modules, and extension template (_template)
  native/              Lightweight Rust daemon (openflux-daemon) and foreground window watcher (astraflux-watcher)
  tests/               550+ unit and theme regression tests (tests/unit/*.test.mjs &amp; tests/theme/*.test.mjs)
  tools/               verify-ext.mjs (6 gates), .afext bundler, pre-push hygiene checks, and build scripts
docs/                  Extension SDK v1, Theme SDK, Rust daemon architecture, MCP guide, and org workflow
tools/ai-adapter-kit/  Zero-install WebHID fingerprint probe and 5-step AI adapter prompts
software/              Stable OTA manifest (manifest.json) and release changelog
release-links/         Multi-channel download links and SHA-256 index
```

### Build &amp; Test from Source

Prerequisites: `Windows 10 / 11 (x64)`, `Node.js 22+` (optional: `Rust stable` for the native daemon; `Inno Setup 6` for the installer).

```powershell
# 1. Install dependencies
cd source
npm install

# 2. Run dev server / production build
npm run dev
npm run build

# 3. Run 550+ unit and theme regression tests (matches GitHub Actions CI)
npm test
```

```powershell
# Run all 6 security &amp; compliance gates on an extension directory or .afext archive
npm run verify:ext -- src/modules/mchose-keyboard

# Bundle an extension into a single-file ESM .afext archive
node tools/build-afext.mjs src/modules/mchose-keyboard

# Optional: enable local pre-push safety hook (run from repo root)
git config --local core.hooksPath .githooks
```

<details>
<summary><b>Optional: Build the Rust Native Daemon</b></summary>

```powershell
cd source/native/openflux-daemon
cargo build --release

# Or use the helper script to compile and sync to source/electron/bin/
node source/tools/build-native-daemon.mjs
```

</details>

### Key Specifications &amp; Guides

| Document | Overview |
| :--- | :--- |
| **[Contributing Guide](CONTRIBUTING.md)** | Multi-repo collaboration, PR workflow, and safety rules |
| **[Security Policy](SECURITY.md)** | Private vulnerability reporting, supported versions, and sandbox boundaries |
| **[AI Device Adapter Guide](docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)** | End-to-end 6-step adaptation loop, hardware-free mock testing, and starter prompt |
| **[Acceptance Checklist &amp; UI Spec](docs/extension-sdk/DEVICE_ACCEPTANCE_CHECKLIST.md)** | Read-back write verification, multi-layout probing, and UI/backend decoupling |
| **[AI Docs Index (`docs/llms.txt`)](docs/llms.txt)** | Concise documentation map, CLI commands, and safety redlines for AI coding tools |
| **[Extension SDK v1](docs/extension-sdk/EXTENSION_SDK_V1.md)** | Manifest schema, Capability Bus, UI Slots, and lifecycle contracts |
| **[Organization &amp; Publishing Guide](docs/COMMUNITY_ORG_GUIDE.md)** | Multi-repo topology, 6 PR gates, and Tencent CNB signed release pipeline |
| **[AI Adapter Kit](tools/ai-adapter-kit/README.md)** | Zero-install WebHID fingerprint probe and 5-step community adapter workflow |
| **[Theme SDK Spec](docs/theme-sdk/THEME_SDK_SPEC.md)** | Semantic component decoupling, design tokens, and `.af-theme.json` spec |
| **[Rust Native Daemon Architecture](docs/NATIVE_DAEMON_ARCHITECTURE.md)** | Foreground watcher, WASAPI loopback, screen sampling, and local IPC |
| **[AI MCP Integration Guide](docs/MCP_INTEGRATION_GUIDE.md)** | Preset configs for 12 AI clients and offline-safe lighting control |

---

## Community

- **QQ Group**: **`1131310645`** ([Join via QQ](https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI))
- **Community Discussions &amp; Ideas**: [GitHub Discussions](https://github.com/OpenFlux-Hub/openflux-hub/discussions)
- **Bug Reports &amp; Feature Requests**: [GitHub Issues](https://github.com/OpenFlux-Hub/openflux-hub/issues)
- **Official Email (Partnerships / Security / Org Contact)**: [`contact@openflux.work`](mailto:contact@openflux.work)

---

## Support &amp; Sponsorship

If **OpenFlux Hub** helps clean up your desktop setup, you can support ongoing development and new hardware acquisition:

<div align="center">

| WeChat Tip Jar | Afdian |
| :---: | :---: |
| <img src="logo/wechat_sponsor.png" alt="WeChat Tip QR Code" width="200" /> | <a href="https://afdian.com/a/Kutaze" target="_blank" rel="noopener noreferrer"><img src="docs/assets/afdian-card-kutaze.png" alt="Afdian Creator Card - Kutaze" width="256" /></a> |
| **Kutaze (WeChat)** | [Visit Afdian (`afdian.com/a/Kutaze`)](https://afdian.com/a/Kutaze) |

</div>

> OpenFlux Hub is a free, non-profit open-source community project — no activation keys required. Official channels are strictly the **QQ Group (`1131310645`)**, GitHub Issues / Discussions, and **`contact@openflux.work`**.

### Sponsors

Thank you to everyone supporting OpenFlux Hub. Click the avatar wall below to view the [full sponsor roster on our website](https://openflux.work/en/#/sponsor).

<div align="center">
  <a href="https://openflux.work/en/#/sponsor" target="_blank" rel="noopener noreferrer">
    <img src="https://api.openflux.work/v1/sponsors.svg" alt="OpenFlux Hub Sponsors" />
  </a>
</div>

---

## Credits &amp; License

- **Protocol &amp; Design References**: [sparklinkplayjoy/keyboard-docs](https://github.com/sparklinkplayjoy/keyboard-docs) · [Octans](https://github.com/s0ng1v/Octans) · [OpenRGB](https://gitlab.com/CalcProgrammer1/OpenRGB) · [Duoasa/QuotaView](https://github.com/Duoasa/QuotaView)
- **Core Stack**: React · Vite · Electron · Rust · Tailwind CSS · Lucide Icons · [KeyCheck](https://keycheck.online/)
- **License**: Released under the [MIT License](LICENSE).
- **Branding Note**: The name `OpenFlux Hub`, logo, and brand assets belong to the maintainers. Community forks or redistributions should use distinct names and icons.
- **Disclaimer**: This is an independent community project with no official affiliation with any peripheral manufacturer. Trademarks are mentioned solely for compatibility description.

---

## Star History

<div align="center">
  <a href="https://star-history.com/#OpenFlux-Hub/openflux-hub&Date" target="_blank" rel="noopener noreferrer">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=OpenFlux-Hub/openflux-hub&type=Date&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=OpenFlux-Hub/openflux-hub&type=Date" />
      <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=OpenFlux-Hub/openflux-hub&type=Date" />
    </picture>
  </a>
</div>

---

## Contributors

Thank you to every developer contributing across all [OpenFlux-Hub](https://github.com/OpenFlux-Hub) repositories.

<div align="center">
  <a href="https://github.com/OpenFlux-Hub" target="_blank" rel="noopener noreferrer">
    <img src="https://api.openflux.work/v1/contributors.svg" alt="OpenFlux-Hub Organization Contributors" />
  </a>
</div>
