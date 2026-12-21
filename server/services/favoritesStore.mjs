import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR =
  process.env.DATA_DIR ||
  process.env.STATE_DIRECTORY ||
  path.resolve(__dirname, '../../data');
const FAVORITES_FILE = path.join(DATA_DIR, 'favorites.json');

export const MEMBER_COLORS = [
  '#10b981', // emerald
  '#38bdf8', // sky
  '#f43f5e', // rose
  '#f59e0b', // amber
  '#a855f7', // purple
  '#ec4899', // pink
  '#14b8a6', // teal
  '#fb923c', // orange
];

const MAX_MEMBERS = 30;

let storeState = null;
let loadPromise = null;
let writeQueue = Promise.resolve();

function slugifyName(name) {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return base || `member-${Date.now().toString(36)}`;
}

function buildInitialState() {
  const rawSeed = (process.env.DEFAULT_FAMILY_MEMBERS || '').trim();
  const names = rawSeed
    ? rawSeed
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean)
        .slice(0, MAX_MEMBERS)
    : [];

  const members = [];
  const usedIds = new Set();
  const now = new Date().toISOString();

  for (const rawName of names) {
    const clean = rawName.slice(0, 32);
    let id = slugifyName(clean);
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${slugifyName(clean)}-${suffix++}`;
    }
    usedIds.add(id);
    members.push({
      id,
      name: clean,
      color: MEMBER_COLORS[members.length % MEMBER_COLORS.length],
      createdAt: now,
    });
  }

  return {
    version: 1,
    members,
    favorites: {},
    updatedAt: now,
  };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') {
    return buildInitialState();
  }
  const members = Array.isArray(raw.members)
    ? raw.members
        .filter((m) => m && typeof m.id === 'string' && typeof m.name === 'string')
        .map((m, idx) => ({
          id: m.id.trim(),
          name: m.name.trim().slice(0, 32),
          color:
            typeof m.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(m.color)
              ? m.color
              : MEMBER_COLORS[idx % MEMBER_COLORS.length],
          createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
        }))
        .filter((m) => m.id && m.name)
    : [];

  const validMemberIds = new Set(members.map((m) => m.id));
  const favorites = {};
  if (raw.favorites && typeof raw.favorites === 'object') {
    for (const [hikeId, list] of Object.entries(raw.favorites)) {
      if (!Array.isArray(list)) continue;
      const cleaned = [...new Set(list.filter((id) => typeof id === 'string' && validMemberIds.has(id)))];
      if (cleaned.length > 0) {
        favorites[hikeId] = cleaned;
      }
    }
  }

  return {
    version: 1,
    members,
    favorites,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

async function ensureLoaded() {
  if (storeState) return storeState;
  if (!loadPromise) {
    loadPromise = (async () => {
      try {
        const text = await fs.readFile(FAVORITES_FILE, 'utf8');
        storeState = normalizeState(JSON.parse(text));
      } catch (err) {
        if (err && err.code !== 'ENOENT') {
          console.error('Failed to read favorites.json, initializing fresh store:', err);
        }
        storeState = buildInitialState();
        // Persist seeded initial state if any default members were configured
        if (storeState.members.length > 0) {
          await persistState(storeState);
        }
      }
      return storeState;
    })();
  }
  return loadPromise;
}

async function persistState(state) {
  const payload = JSON.stringify(state, null, 2);
  const tmpFile = `${FAVORITES_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(tmpFile, payload, 'utf8');
  await fs.rename(tmpFile, FAVORITES_FILE);
}

function enqueueMutation(fn) {
  const next = writeQueue.then(async () => {
    const state = await ensureLoaded();
    const result = await fn(state);
    state.updatedAt = new Date().toISOString();
    await persistState(state);
    return result;
  });
  writeQueue = next.catch(() => {});
  return next;
}

function snapshot(state) {
  return {
    members: state.members,
    favorites: state.favorites,
    updatedAt: state.updatedAt,
    colors: MEMBER_COLORS,
  };
}

export async function getFavoritesState() {
  const state = await ensureLoaded();
  return snapshot(state);
}

export async function addFamilyMember({ name, color } = {}) {
  const cleanName = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, 32) : '';
  if (!cleanName) {
    const err = new Error('Please enter a name');
    err.statusCode = 400;
    throw err;
  }

  return enqueueMutation(async (state) => {
    // If a member with the same name already exists (case-insensitive), return them cleanly
    const existing = state.members.find(
      (m) => m.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      return { member: existing, created: false, ...snapshot(state) };
    }

    if (state.members.length >= MAX_MEMBERS) {
      const err = new Error(`Maximum of ${MAX_MEMBERS} people reached`);
      err.statusCode = 400;
      throw err;
    }

    const usedIds = new Set(state.members.map((m) => m.id));
    const baseId = slugifyName(cleanName);
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix++}`;
    }

    const usedColors = new Set(state.members.map((m) => m.color));
    const chosenColor =
      typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color)
        ? color
        : MEMBER_COLORS.find((c) => !usedColors.has(c)) ||
          MEMBER_COLORS[state.members.length % MEMBER_COLORS.length];

    const member = {
      id,
      name: cleanName,
      color: chosenColor,
      createdAt: new Date().toISOString(),
    };
    state.members.push(member);
    return { member, created: true, ...snapshot(state) };
  });
}

export async function removeFamilyMember(memberId) {
  const id = typeof memberId === 'string' ? memberId.trim() : '';
  if (!id) {
    const err = new Error('Member ID is required');
    err.statusCode = 400;
    throw err;
  }

  return enqueueMutation(async (state) => {
    const idx = state.members.findIndex((m) => m.id === id);
    if (idx === -1) {
      const err = new Error('Person not found');
      err.statusCode = 404;
      throw err;
    }

    state.members.splice(idx, 1);
    for (const [hikeId, list] of Object.entries(state.favorites)) {
      const filtered = list.filter((mId) => mId !== id);
      if (filtered.length > 0) {
        state.favorites[hikeId] = filtered;
      } else {
        delete state.favorites[hikeId];
      }
    }

    return snapshot(state);
  });
}

export async function toggleHikeFavorite({ hikeId, memberId, validHikeIds }) {
  const cleanHikeId = typeof hikeId === 'string' ? hikeId.trim() : '';
  const cleanMemberId = typeof memberId === 'string' ? memberId.trim() : '';

  if (!cleanHikeId || (validHikeIds && !validHikeIds.has(cleanHikeId))) {
    const err = new Error('Unknown hike ID');
    err.statusCode = 400;
    throw err;
  }

  return enqueueMutation(async (state) => {
    const memberExists = state.members.some((m) => m.id === cleanMemberId);
    if (!memberExists) {
      const err = new Error('Selected person not found');
      err.statusCode = 404;
      throw err;
    }

    const current = state.favorites[cleanHikeId] || [];
    const exists = current.includes(cleanMemberId);
    const next = exists
      ? current.filter((id) => id !== cleanMemberId)
      : [...current, cleanMemberId];

    if (next.length > 0) {
      state.favorites[cleanHikeId] = next;
    } else {
      delete state.favorites[cleanHikeId];
    }

    return {
      hikeId: cleanHikeId,
      memberId: cleanMemberId,
      favorited: !exists,
      ...snapshot(state),
    };
  });
}

export { DATA_DIR, FAVORITES_FILE };
