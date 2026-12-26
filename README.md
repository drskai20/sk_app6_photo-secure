# PatternVault

A local-first, zero-knowledge encrypted photo, video, and file vault with no accounts, no tracking, and no central key servers.

This repository contains two parts:

1. **Mobile App (`mobile/`)** — An **Expo / React Native (TypeScript)** app targeting both **iOS** and **Android**, with the full architecture roadmap in [ARCHITECTURE.md](./ARCHITECTURE.md).
2. **Web Crypto Prototype (root directory)** — A standalone browser and Node.js demo implementing the core encryption, decoy vault, and duress-wipe logic with zero external dependencies.

---

## Key Features

- **Real File Encryption:** Photos, videos, notes, and documents are encrypted locally with **AES-256-GCM** using a random master key wrapped by a key derived from your pattern (**PBKDF2-HMAC-SHA256**, 600,000 iterations).
- **5×5 Pattern Lock (No Accounts):** Draw a custom pattern to unlock your vault. Keys stay strictly on your device and are cleared from memory when locked.
- **Decoy & Duress Vaults:** No vault list or "wrong password" error is ever shown. Different patterns open separate vaults; a designated duress pattern overwrites all other local vault slots with random noise.
- **Privacy Controls:** Auto-Lock timer (1 / 2 / 5 minutes), Hide Filenames option, Dark Mode, no ads, and no cross-app tracking.
- **Backup, Sync & Transfer (Planned Native Phases):** Client-side encrypted backup (iCloud on iOS / Google Drive AppData on Android), multi-device sync, direct local Wi-Fi phone-to-phone transfer, and isolated passphrase-protected shared vaults.

---

## Repository Structure

```text
sk_app6/
├── ARCHITECTURE.md          # Full iOS & Android technical blueprint and roadmap
├── README.md                # Project overview and setup instructions
├── mobile/                  # Expo / React Native (TypeScript) app for iOS & Android
│   ├── App.tsx              # Navigation & background Auto-Lock timer
│   ├── app.json             # iOS/Android config & permissions
│   ├── package.json         # Mobile dependencies & scripts
│   └── src/
│       ├── components/      # 5×5 touch/drag PatternGrid
│       ├── core/            # Crypto contract, secure storage & plan entitlements
│       ├── screens/         # LockScreen, VaultScreen, SettingsScreen
│       ├── services/        # Backup, Wi-Fi transfer, shared vaults & media services
│       └── types/           # Shared TypeScript interfaces
├── crypto-core.js           # Zero-dependency Web Crypto vault engine
├── verify.mjs               # Automated Node.js cryptographic verification suite
├── index.html               # Local-first web prototype UI
├── styles.css               # Web prototype styles
└── app.js                   # Web prototype controller
```

---

## Getting Started

### 1. Mobile App (iOS & Android)

Requirements: Node.js 18+ and either **Xcode** (for iOS Simulator), **Android Studio** (for Android Emulator), or **Expo Go** on a physical phone.

```bash
cd mobile
npm install
npx expo start
```

- Press **`i`** to open in the **iOS Simulator**.
- Press **`a`** to open in an **Android Emulator**.
- Scan the QR code with **Expo Go** (Android) or the **Camera app** (iPhone).

Run TypeScript type checking:

```bash
cd mobile
npm run typecheck
```

### 2. Core Crypto Verification (Node.js)

Runs automated tests verifying encryption, metadata hiding, exact decryption, silent wrong-pattern handling, single-byte tamper rejection, and duress wipe:

```bash
node verify.mjs
```

### 3. Web Prototype (Browser)

Web Crypto requires `localhost` or `https:`. From the repository root:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

---

## Current Status & Known Limitations

- **Mobile app (`mobile/`):** UI scaffold, 5×5 pattern lock, Auto-Lock timer, Hide Filenames, entitlement gating (Free vs. Pro), and native service interfaces are ready. On-device native AES-256-GCM / PBKDF2 bindings, camera capture, folder import/export, MKV/WebM/AVI remuxing, cloud backup, and local Wi-Fi transfer are planned next phases (see [ARCHITECTURE.md](./ARCHITECTURE.md)).
- **Web prototype:**
  - Uses browser `localStorage` rather than iOS Keychain / Secure Enclave or Android Keystore.
  - Key slots are fixed-size noise-padded, though per-slot item counts in `itemsBySlot` are not yet padded to uniform size.
  - `duressSlotTagHex` stores an opaque 16-byte tag (never the plaintext pattern), though a non-null value indicates a duress vault is configured.
