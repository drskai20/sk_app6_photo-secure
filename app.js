import {
  DEFAULT_ITERATIONS,
  createEmptyStore,
  encryptVaultItem,
  estimatePatternEntropyBits,
  randomBytes,
  bytesToHex,
  setDuressSlot,
  unlockStore,
} from "./crypto-core.js";

const STORAGE_KEY = "patternvault.store.v1";

const el = (id) => document.getElementById(id);

const patternBoard = el("pattern-board");
const patternSvg = el("pattern-svg");
const nodeCountEl = el("node-count");
const entropyBitsEl = el("entropy-bits");
const iterationsSelect = el("iterations-select");
const createToggle = el("create-toggle");
const btnClear = el("btn-clear-pattern");
const btnUnlock = el("btn-unlock");
const lockStatus = el("lock-status");

const lockView = el("lock-view");
const vaultView = el("vault-view");
const pillState = el("pill-state");
const vaultTitle = el("vault-title");
const vaultSubtitle = el("vault-subtitle");
const btnLock = el("btn-lock");

const noteTitle = el("note-title");
const noteBody = el("note-body");
const btnAddNote = el("btn-add-note");
const fileInput = el("file-input");
const btnAddFile = el("btn-add-file");
const btnMarkDuress = el("btn-mark-duress");
const itemCountEl = el("item-count");
const itemsList = el("items-list");

const inspMode = el("insp-mode");
const inspTag = el("insp-tag");
const inspSalt = el("insp-salt");
const inspTime = el("insp-time");
const inspDuress = el("insp-duress");
const inspSlots = el("insp-slots");
const rawStorePreview = el("raw-store-preview");
const btnResetStore = el("btn-reset-store");

let currentPattern = [];
let isDragging = false;
let session = null;

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Fall through to creating a fresh padded store
  }
  const fresh = createEmptyStore(Number(iterationsSelect.value) || DEFAULT_ITERATIONS);
  saveStore(fresh);
  return fresh;
}

function saveStore(store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  renderRawStore(store);
}

function renderRawStore(store) {
  const preview = {
    version: store.version,
    iterations: store.iterations,
    slotCount: store.slotCount,
    duressArmed: Boolean(store.duressSlotTagHex),
    slots: store.slots.map((s) => ({
      slotId: s.slotId,
      salt: s.saltB64.slice(0, 12) + "…",
      iv: s.ivB64.slice(0, 12) + "…",
      wrappedKey: s.wrappedB64.slice(0, 16) + "…",
      tag: s.slotTagHex.slice(0, 12) + "…",
    })),
    encryptedItemRecords: Object.values(store.itemsBySlot || {}).reduce(
      (sum, arr) => sum + arr.length,
      0
    ),
  };
  rawStorePreview.textContent = JSON.stringify(preview, null, 2);
  inspDuress.textContent = store.duressSlotTagHex ? "yes (opaque tag)" : "no";
  inspSlots.textContent = String(store.slots.length);
}

function buildPatternGrid() {
  for (let i = 0; i < 25; i++) {
    const wrap = document.createElement("div");
    wrap.className = "pattern-dot-wrap";
    wrap.dataset.index = String(i);

    const dot = document.createElement("div");
    dot.className = "pattern-dot";
    wrap.appendChild(dot);

    wrap.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      isDragging = true;
      addNode(i);
    });
    wrap.addEventListener("pointerenter", () => {
      if (isDragging) addNode(i);
    });
    patternBoard.appendChild(wrap);
  }

  window.addEventListener("pointerup", () => {
    isDragging = false;
  });
}

function addNode(index) {
  if (currentPattern.includes(index)) return;
  currentPattern.push(index);
  renderPattern();
}

function clearPattern() {
  currentPattern = [];
  renderPattern();
}

function nodeCenter(index) {
  const col = index % 5;
  const row = Math.floor(index / 5);
  const pad = 18;
  const step = (300 - pad * 2) / 5;
  return {
    x: pad + step * (col + 0.5),
    y: pad + step * (row + 0.5),
  };
}

function renderPattern() {
  const wraps = patternBoard.querySelectorAll(".pattern-dot-wrap");
  wraps.forEach((w) => {
    const idx = Number(w.dataset.index);
    const pos = currentPattern.indexOf(idx);
    w.classList.toggle("active", pos !== -1);
    const existingBadge = w.querySelector(".order-badge");
    if (existingBadge) existingBadge.remove();
    if (pos !== -1) {
      const badge = document.createElement("span");
      badge.className = "order-badge";
      badge.textContent = String(pos + 1);
      w.appendChild(badge);
    }
  });

  patternSvg.innerHTML = "";
  if (currentPattern.length > 1) {
    const points = currentPattern.map((idx) => {
      const c = nodeCenter(idx);
      return `${c.x},${c.y}`;
    });
    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    poly.setAttribute("points", points.join(" "));
    poly.setAttribute("fill", "none");
    poly.setAttribute("stroke", "#4f9cf9");
    poly.setAttribute("stroke-width", "4");
    poly.setAttribute("stroke-linecap", "round");
    poly.setAttribute("stroke-linejoin", "round");
    poly.setAttribute("opacity", "0.85");
    patternSvg.appendChild(poly);
  }

  nodeCountEl.textContent = String(currentPattern.length);
  entropyBitsEl.textContent = `${estimatePatternEntropyBits(currentPattern)} bits`;
  btnUnlock.disabled = currentPattern.length < 4;
}

async function handleUnlock() {
  if (currentPattern.length < 4) return;
  btnUnlock.disabled = true;
  lockStatus.textContent = "Deriving AES-256 key via PBKDF2-SHA256…";

  const store = loadStore();
  store.iterations = Number(iterationsSelect.value) || DEFAULT_ITERATIONS;

  const t0 = performance.now();
  const result = await unlockStore(store, currentPattern, {
    createIfMissing: createToggle.checked,
  });
  const elapsed = Math.round(performance.now() - t0);

  if (result.mode === "created" || result.duressTriggered) {
    saveStore(store);
  } else {
    renderRawStore(store);
  }

  session = { ...result, store };
  inspMode.textContent = result.duressTriggered ? "unlocked (normal)" : result.mode;
  inspTag.textContent = result.slotTagHex.slice(0, 20) + "…";
  inspSalt.textContent = result.saltHex.slice(0, 20) + "…";
  inspTime.textContent = `${elapsed} ms (${result.iterations.toLocaleString()} rounds)`;

  lockView.classList.add("hidden");
  vaultView.classList.remove("hidden");
  pillState.textContent = "Unlocked";
  pillState.classList.add("unlocked");

  if (result.mode === "empty-decoy") {
    vaultTitle.textContent = "Vault (Empty)";
    vaultSubtitle.textContent =
      "No existing slot matched this pattern — opened an isolated empty view with no error message.";
    btnAddNote.disabled = true;
    btnAddFile.disabled = true;
    btnMarkDuress.disabled = true;
  } else {
    vaultTitle.textContent = "Vault Unlocked";
    vaultSubtitle.textContent = `Slot ${result.slotId} · Master key held only in volatile memory.`;
    btnAddNote.disabled = false;
    btnAddFile.disabled = false;
    btnMarkDuress.disabled = false;
  }

  renderItems();
  clearPattern();
}

function handleLock() {
  session = null;
  vaultView.classList.add("hidden");
  lockView.classList.remove("hidden");
  pillState.textContent = "Locked";
  pillState.classList.remove("unlocked");
  inspMode.textContent = "locked";
  inspTag.textContent = "—";
  inspSalt.textContent = "—";
  lockStatus.textContent = "Vault locked. In-memory key reference cleared.";
  clearPattern();
}

function renderItems() {
  if (!session || session.items.length === 0) {
    itemCountEl.textContent = "0";
    itemsList.innerHTML = `<p class="muted small">This vault is empty.</p>`;
    return;
  }

  itemCountEl.textContent = String(session.items.length);
  itemsList.innerHTML = "";
  const dec = new TextDecoder();

  for (const item of session.items) {
    const card = document.createElement("div");
    card.className = "item-card";

    const head = document.createElement("div");
    head.className = "item-head";

    const title = document.createElement("span");
    title.className = "item-title";
    title.textContent = item.meta.name || "Untitled";

    const meta = document.createElement("span");
    meta.className = "item-meta";
    meta.textContent = `AES-GCM tag ${item.record.authTagHex.slice(0, 10)}… · ${item.record.sizeBytes}B`;

    head.append(title, meta);
    card.appendChild(head);

    if (item.meta.kind === "note") {
      const p = document.createElement("p");
      p.className = "item-body";
      p.textContent = dec.decode(item.plainBytes);
      card.appendChild(p);
    } else if (item.meta.mime && item.meta.mime.startsWith("image/")) {
      const blob = new Blob([item.plainBytes], { type: item.meta.mime });
      const img = document.createElement("img");
      img.src = URL.createObjectURL(blob);
      img.alt = item.meta.name || "Decrypted image";
      img.style.maxWidth = "100%";
      img.style.borderRadius = "8px";
      img.style.maxHeight = "220px";
      img.style.objectFit = "contain";
      card.appendChild(img);
    } else {
      const dl = document.createElement("a");
      const blob = new Blob([item.plainBytes], {
        type: item.meta.mime || "application/octet-stream",
      });
      dl.href = URL.createObjectURL(blob);
      dl.download = item.meta.name || "file.bin";
      dl.textContent = `Download decrypted file (${item.meta.name || "file.bin"})`;
      dl.style.color = "#9ecbff";
      dl.style.fontSize = "0.84rem";
      card.appendChild(dl);
    }

    itemsList.appendChild(card);
  }
}

async function handleAddNote() {
  if (!session || !session.masterKey) return;
  const text = noteBody.value.trim();
  if (!text) return;

  const title = noteTitle.value.trim() || "Untitled Note";
  const plainBytes = new TextEncoder().encode(text);
  const itemId = bytesToHex(randomBytes(8));

  const record = await encryptVaultItem(session.masterKey, session.slotId, itemId, plainBytes, {
    kind: "note",
    name: title,
    mime: "text/plain",
    createdAt: new Date().toISOString(),
  });

  if (!session.store.itemsBySlot[session.slotId]) {
    session.store.itemsBySlot[session.slotId] = [];
  }
  session.store.itemsBySlot[session.slotId].push(record);
  saveStore(session.store);

  session.items.push({
    id: itemId,
    plainBytes,
    meta: { kind: "note", name: title, mime: "text/plain" },
    record,
  });

  noteTitle.value = "";
  noteBody.value = "";
  renderItems();
}

async function handleAddFile() {
  if (!session || !session.masterKey) return;
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;

  const buf = await file.arrayBuffer();
  const plainBytes = new Uint8Array(buf);
  const itemId = bytesToHex(randomBytes(8));
  const meta = {
    kind: "file",
    name: file.name,
    mime: file.type || "application/octet-stream",
    createdAt: new Date().toISOString(),
  };

  const record = await encryptVaultItem(session.masterKey, session.slotId, itemId, plainBytes, meta);
  if (!session.store.itemsBySlot[session.slotId]) {
    session.store.itemsBySlot[session.slotId] = [];
  }
  session.store.itemsBySlot[session.slotId].push(record);
  saveStore(session.store);

  session.items.push({ id: itemId, plainBytes, meta, record });
  fileInput.value = "";
  renderItems();
}

function handleMarkDuress() {
  if (!session || !session.masterKey) return;
  setDuressSlot(session.store, session.slotTagHex);
  saveStore(session.store);
  vaultSubtitle.textContent =
    "Duress armed on this vault’s pattern. Drawing it later wipes all other slots silently.";
}

function handleResetStore() {
  localStorage.removeItem(STORAGE_KEY);
  const fresh = createEmptyStore(Number(iterationsSelect.value) || DEFAULT_ITERATIONS);
  saveStore(fresh);
  if (session) handleLock();
}

buildPatternGrid();
renderPattern();
renderRawStore(loadStore());

btnClear.addEventListener("click", clearPattern);
btnUnlock.addEventListener("click", handleUnlock);
btnLock.addEventListener("click", handleLock);
btnAddNote.addEventListener("click", handleAddNote);
btnAddFile.addEventListener("click", handleAddFile);
btnMarkDuress.addEventListener("click", handleMarkDuress);
btnResetStore.addEventListener("click", handleResetStore);
