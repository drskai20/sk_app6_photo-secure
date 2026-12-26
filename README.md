<p align="center">
  <img src="./assets/banner.svg" alt="PatternVault — Local-First Zero-Knowledge Encrypted Vault" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Encryption-AES--256--GCM-4f9cf9?style=for-the-badge" alt="AES-256-GCM" />
  <img src="https://img.shields.io/badge/KDF-PBKDF2--SHA256%20(600k)-24d2b5?style=for-the-badge" alt="PBKDF2-SHA256" />
  <img src="https://img.shields.io/badge/Mobile-Expo%20%2F%20React%20Native-111827?style=for-the-badge&logo=expo" alt="Expo React Native" />
  <img src="https://img.shields.io/badge/Platform-iOS%20%7C%20Android%20%7C%20Web-1f2937?style=for-the-badge" alt="iOS Android Web" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
</p>

<p align="center">
  <strong>Local-first, zero-knowledge encrypted photo, video, and file vault.</strong><br/>
  No accounts. No tracking. No central key servers. Your pattern stays on your device.
</p>

---

## Mobile App Preview (iOS & Android)

<p align="center">
  <img src="./assets/mobile-preview.jpg" alt="PatternVault iOS and Android UI Preview — Lock Screen, Vault Unlocked, Settings & Security" width="100%" />
</p>

<p align="center">
  <sub>Design preview of the <strong>PatternVault</strong> mobile screens built in <code>mobile/</code> (Lock Screen · Vault Workspace · Settings &amp; Security).</sub>
</p>

---

## Live Web Crypto Prototype

<p align="center">
  <img src="./assets/web-prototype.png" alt="PatternVault Live Web Crypto Prototype Screenshot" width="100%" />
</p>

<p align="center">
  <sub>Actual screenshot of the runnable browser prototype (<code>index.html</code>) showing the interactive 5×5 pattern grid and Live Crypto Inspector reading raw noise-padded <code>localStorage</code> slots.</sub>
</p>

---

## Key Features

| Category | Feature | Details |
| --- | --- | --- |
| **Security** | **AES-256-GCM Encryption** | Random 256-bit master key per vault; unique 12-byte IV & authentication tag per file and metadata block. |
| **Key Derivation** | **5×5 Pattern + PBKDF2** | 600,000 rounds of PBKDF2-HMAC-SHA256 derive a key-encryption key directly from your drawn pattern. |
| **Plausible Deniability** | **Decoy & Duress Vaults** | No vault list or "wrong password" error. Different patterns open separate vaults; a duress pattern overwrites other local slots with CSPRNG noise. |
| **Privacy** | **Zero-Knowledge & Local-First** | No sign-up, no ads, no analytics, Hide Filenames toggle, and 1 / 2 / 5-minute background Auto-Lock. |
| **Backup & Sync** | **Encrypted Backup (Planned)** | Client-side encrypted backup (iCloud private DB on iOS, Google Drive AppData on Android) + multi-device sync. |
| **Transfer & Sharing** | **Wi-Fi Move & Shared Vaults (Planned)** | Direct phone-to-phone transfer over local Wi-Fi and isolated passphrase-wrapped shared vaults. |

---

## Repository Structure

```text
sk_app6_photo-secure/
├── assets/
│   ├── banner.svg           # Crisp vector hero banner
│   ├── mobile-preview.jpg   # Mobile UI showcase preview
│   └── web-prototype.png    # Captured screenshot of the live web prototype
├── mobile/                  # Expo / React Native (TypeScript) app for iOS & Android
│   ├── App.tsx              # Navigation & background Auto-Lock timer
│   ├── app.json             # iOS & Android configuration and permissions
│   ├── package.json         # Mobile dependencies & scripts
│   └── src/
│       ├── components/      # 5×5 touch/drag PatternGrid
│       ├── core/            # Crypto contract, secure storage & plan entitlements
│       ├── screens/         # LockScreen, VaultScreen, SettingsScreen
│       ├── services/        # Backup, Wi-Fi transfer, shared vaults & media services
│       └── types/           # Shared TypeScript interfaces
├── ARCHITECTURE.md          # Full iOS & Android technical blueprint and roadmap
├── crypto-core.js           # Zero-dependency Web Crypto vault engine
├── verify.mjs               # Automated Node.js cryptographic verification suite
├── index.html               # Local-first web prototype UI
├── styles.css               # Web prototype styles
└── app.js                   # Web prototype controller
```

---

## Quick Start

### 1. Mobile App (iOS & Android)

Requirements: **Node.js 18+**, and **Xcode** (iOS Simulator), **Android Studio** (Android Emulator), or **Expo Go** on a physical phone.

```bash
cd mobile
npm install
npx expo start
```

- Press **`i`** → open in **iOS Simulator**
- Press **`a`** → open in **Android Emulator**
- Scan the QR code → open on your phone with **Expo Go** / **Camera**

Type-check the mobile codebase:

```bash
cd mobile
npm run typecheck
```

### 2. Automated Cryptographic Verification

```bash
node verify.mjs
```

```text
Running PatternVault cryptographic verification...

✓ 1. Real vault created; plaintext & metadata hidden in AES-256-GCM ciphertext
✓ 2. Correct pattern unwraps master key & decrypts exact bytes + metadata
✓ 3. Wrong pattern silently returns empty decoy view (no wrong-password error)
✓ 4. Single-byte ciphertext tamper rejected by AES-256-GCM auth tag
✓ 5. Duress pattern opens harmless vault and destroys real vault slots

All 5 cryptographic verification checks passed.
```

### 3. Live Web Crypto Prototype

Web Crypto requires `localhost` or `https:`:

```bash
python3 -m http.server 8001
```

Then open **http://localhost:8001** in your browser.

---

## Roadmap & Current Status

- **Completed**
  - Zero-dependency Web Crypto vault engine (`crypto-core.js`) + automated verification suite (`verify.mjs`)
  - Interactive browser prototype with Live Crypto Inspector (`index.html`, `styles.css`, `app.js`)
  - Expo / React Native (TypeScript) mobile scaffold with 5×5 `PatternGrid`, `LockScreen`, `VaultScreen`, `SettingsScreen`, Auto-Lock timer, Hide Filenames, and Free vs. Pro entitlement gating
  - Full iOS & Android engineering blueprint ([ARCHITECTURE.md](./ARCHITECTURE.md))
- **Next Phases**
  - Native CryptoKit (iOS) & Android Keystore (StrongBox) AES-256-GCM + 4 MiB chunked streaming AEAD for large videos
  - Direct vault camera capture (`expo-camera`) & recursive folder import/export
  - On-device MKV/WebM/AVI remux playback & encrypted thumbnail cache
  - Encrypted iCloud / Google Drive AppData backup, local Wi-Fi transfer, shared vaults & StoreKit / Play Billing
