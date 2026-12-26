# Mobile Vault App Blueprint (iOS & Android)

Full architecture and implementation roadmap for a **local-first, zero-knowledge encrypted photo, video & file vault** — built as a single **Expo / React Native (TypeScript)** codebase targeting both **iPhone (iOS)** and **Android**.

---

## 1. Security & Cryptographic Architecture

| Layer | Design | iOS Native Backing | Android Native Backing |
| --- | --- | --- | --- |
| **Encryption Cipher** | AES-256-GCM (confidentiality + 16-byte integrity tag, unique random 12-byte IV per file & metadata block) | CryptoKit / native AES-GCM | `javax.crypto` / Android Keystore / native AES-GCM |
| **Large File Encryption** | Chunked streaming AEAD (4 MiB chunks, each with unique nonce derived from base IV + chunk index + AAD) to prevent OOM on 4K videos | Streaming `InputStream`/`OutputStream` | Streaming `FileChannel` |
| **Key Derivation** | PBKDF2-HMAC-SHA256 (600,000 rounds; upgrade path to Argon2id) on 5×5 pattern string + random 16-byte per-vault salt | `CommonCrypto` / `CryptoKit` | `SecretKeyFactory` / native Argon2id |
| **Key Hierarchy** | `Pattern → KEK → unwraps random 256-bit Master Key → encrypts files & metadata` | Keychain + Secure Enclave wrap (`kSecAttrAccessibleWhenUnlockedThisDeviceOnly`) | Android Keystore (`StrongBox` where available) |
| **Memory Handling** | Master key held only in volatile memory while unlocked; cleared immediately on Lock, backgrounding, or Auto-Lock timer | Zeroized `Data` buffer | Zeroized `ByteArray` |
| **Plausible Deniability** | Fixed number of noise-padded vault slots; **never lists vaults**; wrong pattern silently opens an isolated empty/decoy vault | Same opaque directory layout | Same opaque directory layout |
| **Duress Vault (Pro)** | Designated pattern marks an opaque 16-byte slot tag; drawing it overwrites all other local slot keys & encrypted blobs with CSPRNG noise, then opens the harmless decoy vault | Atomic overwrite + delete | Atomic overwrite + delete |
| **Hide Filenames** | Filenames, MIME types, and timestamps are encrypted inside a separate AES-GCM metadata blob; disk files use random UUID names (`<uuid>.pvenc`) | App sandbox `Library/Application Support/Vault/` (excluded from unencrypted backup) | App-private `filesDir/vault/` (`android:allowBackup="false"`) |

---

## 2. Feature Matrix

| Feature | Mobile Module | Implementation Notes |
| --- | --- | --- |
| **AES-256-GCM encryption** | `mobile/src/core/crypto.ts` | Per-file & per-metadata AES-256-GCM with AAD binding (`slotId:itemId`) |
| **5×5 Pattern lock (no account)** | `mobile/src/components/PatternGrid.tsx` | `PanResponder` + `react-native-svg`; live entropy feedback; no PIN to shoulder-surf |
| **Decoy vaults** | `mobile/src/core/storage.ts` | Fixed-size noise slots; silent empty vault on unmatched pattern |
| **Duress vault (Pro)** | `mobile/src/core/storage.ts` | Wipes other local slots seamlessly on unlock; never destroys remote backup unless user opts in |
| **Record video & take photos straight into vault** | `mobile/src/services/mediaService.ts` | `expo-camera` writes to temp cache → encrypts directly to `.pvenc` → deletes temp immediately (never touches Camera Roll / MediaStore) |
| **Import from Photos, Files, drag & drop** | `mobile/src/services/mediaService.ts` | `expo-image-picker` + `expo-document-picker`; optional prompt to delete original from Photos |
| **Folders & custom file order** | `mobile/src/types/vault.ts` | Encrypted folder tree + `sortOrder` inside encrypted metadata (never leaked on disk) |
| **Import/export entire folders + subfolders** | `mobile/src/services/mediaService.ts` | Recursive directory traversal on import; decrypt-to-temp + share sheet / zip export |
| **Encrypted gallery & large files** | `mobile/src/screens/VaultScreen.tsx` | Virtualized `FlatList` grid with decrypted-on-demand encrypted thumbnails (LRU memory cache only) |
| **MKV / WebM / AVI playback, audio, GIF/WebP, PDF/Office/iWork** | `mobile/src/services/mediaService.ts` | On-device remux/transcode queue (FFmpegKit / native AVPlayer + ExoPlayer); `react-native-pdf` / QuickLook (iOS) / PDFRenderer (Android) |
| **Dark mode & No ads / tracking** | `mobile/src/screens/*` | Strict dark theme; zero ad SDKs, zero analytics/IDFA/AAID permissions |
| **1/2/5-minute Auto-Lock** | `mobile/App.tsx` | `AppState` listener + inactivity timer; clears in-memory master key & hides preview in app switcher |
| **Background encrypted backup (Free & Pro)** | `mobile/src/services/backupService.ts` | **On by default**: uploads *already-encrypted* `.pvenc` blobs + encrypted manifest + recovery token. iOS: CloudKit private DB / iCloud Container. Android: Google Drive `appDataFolder` or user-owned S3/R2 |
| **Multi-device sync (Pro)** | `mobile/src/services/backupService.ts` | CRDT / LWW encrypted metadata manifest + delta blob upload/download |
| **Direct Wi-Fi phone transfer (no cloud)** | `mobile/src/services/wifiTransferService.ts` | Local mDNS (Bonjour on iOS / NSD on Android) discovery + QR/short-code pairing + ephemeral X25519 key exchange + chunked encrypted TCP stream |
| **Shared vaults (Pro create, Free open)** | `mobile/src/services/sharedVaultService.ts` | Separate isolated vault wrapped by a passphrase-derived key (user shares passphrase out-of-band); main vault keys remain completely isolated |
| **Alternate app icons (Pro)** | `mobile/src/screens/SettingsScreen.tsx` | Native iOS `setAlternateIconName` & Android `activity-alias` launcher icons |
| **Free vs. Pro plans** | `mobile/src/core/entitlements.ts` | Free: **3 vaults, 100 photos, 10 videos**, encrypted backup included. Pro: unlimited + duress + shared vault creation + multi-device sync + alt icons (weekly / annual 7-day trial / lifetime via StoreKit 2 & Play Billing / RevenueCat) |

---

## 3. Recommended Phased Build Order

1. **Phase 1 — Core Vault (Scaffolded in `mobile/`)**
   - Pattern lock, PBKDF2 + AES-256-GCM key wrapping, noise-padded vault slots, decoy & duress logic, encrypted folders/notes/items, Hide Filenames toggle, Auto-Lock (1/2/5 min), Free/Pro entitlement checks, dark UI.
2. **Phase 2 — Native Media & Security Hardening**
   - Swap placeholder crypto adapter for native CryptoKit / Android Keystore + chunked 4 MiB streaming AEAD.
   - Add `expo-camera` direct capture, Photo Library / Files recursive folder import, QuickLook / PDF thumbnails, and `FFmpeg` remux for MKV/WebM/AVI.
   - Add screenshot/app-switcher blur shield (`FLAG_SECURE` on Android, privacy overlay view on iOS).
3. **Phase 3 — Encrypted Backup, Wi-Fi Transfer & Shared Vaults**
   - iCloud CloudKit private database (iOS) & Google Drive `appDataFolder` (Android) background sync with live progress & recovery token flow.
   - Local Wi-Fi direct transfer (Bonjour/NSD + ephemeral key exchange).
   - Shared vault passphrase envelope + encrypted bundle export/import.
4. **Phase 4 — Monetization & Alternate App Icons**
   - Integrate StoreKit 2 / Google Play Billing (or RevenueCat) for Weekly, Annual (7-day trial), and Lifetime plans.
   - Register native alternate app icons on iOS and Android.

---

## 4. Platform-Specific Security Checklists

### iOS (iPhone)
- `NSFileProtectionComplete` on vault directory.
- Exclude vault directory from unencrypted iTunes/Finder backups (`isExcludedFromBackup = true`).
- Wrap per-device salt/pepper inside Keychain with `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`.
- Use `NSCameraUsageDescription`, `NSMicrophoneUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSLocalNetworkUsageDescription` (Wi-Fi transfer) and `NSBonjourServices`.

### Android
- Set `android:allowBackup="false"` and `android:fullBackupContent="false"` in `AndroidManifest.xml`.
- Enable `FLAG_SECURE` on vault screens to block screenshots and Recents thumbnails.
- Store app pepper inside Android Keystore (preferring StrongBox when available).
- Use `ACCESS_LOCAL_NETWORK` / NSD permissions for Wi-Fi transfer; scoped storage for safe folder import/export.
