'use strict';

// macOS counterpart of the reference app's auto-updater. It never downloads or
// installs anything itself: it asks the themed React dialog for permission and
// then opens the signed GitHub release asset in the default browser so the user
// can install the downloaded app manually.
const { app, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const FIRST_CHECK_DELAY_MS = 15_000;
const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 25_000;

const GITHUB_OWNER = 'QasemNik';
const GITHUB_REPO = 'quran-macos';
const RELEASES_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
const RELEASE_PREFIX = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/download/`;

let started = false;
let pendingResponse = null;
let interval = null;

function log(level, message, details) {
  try {
    const directory = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(directory, { recursive: true });
    const suffix = details ? ` ${JSON.stringify(details)}` : '';
    fs.appendFileSync(
      path.join(directory, 'updater.log'),
      `${new Date().toISOString()} [${level}] ${message}${suffix}\r\n`,
      'utf8'
    );
  } catch {
    // Logging must never prevent normal app use.
  }
}

function getMainWindow(getWindow) {
  const window = typeof getWindow === 'function' ? getWindow() : null;
  return window && !window.isDestroyed() ? window : null;
}

function sendToRenderer(getWindow, channel, payload) {
  const window = getMainWindow(getWindow);
  if (!window || window.webContents.isDestroyed()) return;
  window.webContents.send(channel, payload);
}

/** The renderer owns the dialog; the main process only receives its decision. */
function registerUpdaterResponder(isTrustedRenderer) {
  ipcMain.handle('updater:respond', (event, accepted) => {
    if (!isTrustedRenderer(event) || typeof accepted !== 'boolean') return false;
    if (typeof pendingResponse !== 'function') return false;
    const resolve = pendingResponse;
    pendingResponse = null;
    resolve(accepted);
    return true;
  });
}

function askToUpdate(getWindow, version) {
  return new Promise((resolve) => {
    const window = getMainWindow(getWindow);
    if (!window) {
      resolve(false);
      return;
    }
    pendingResponse = resolve;
    window.once('closed', () => {
      if (pendingResponse === resolve) {
        pendingResponse = null;
        resolve(false);
      }
    });
    sendToRenderer(getWindow, 'updater:available', { version });
  });
}

function parseVersion(value) {
  if (typeof value !== 'string' || !/^\d+\.\d+\.\d+$/.test(value)) return null;
  return value.split('.').map((part) => Number.parseInt(part, 10));
}

function compareStableVersions(left, right) {
  const a = parseVersion(left);
  const b = parseVersion(right);
  if (!a || !b) return null;
  for (let index = 0; index < 3; index += 1) {
    if (a[index] > b[index]) return 1;
    if (a[index] < b[index]) return -1;
  }
  return 0;
}

function releaseDownloadUrl(assets) {
  if (!Array.isArray(assets)) return null;
  const asset = assets.find((candidate) => {
    if (!candidate || typeof candidate !== 'object') return false;
    const name = candidate.name;
    const url = candidate.browser_download_url;
    return typeof name === 'string'
      && (name.endsWith('.dmg') || name.endsWith('.zip'))
      && typeof url === 'string'
      && url.startsWith(RELEASE_PREFIX)
      && !url.includes('..')
      && !url.includes('?')
      && !url.includes('#');
  });
  return asset ? asset.browser_download_url : null;
}

async function fetchLatestRelease() {
  const response = await fetch(RELEASES_API, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      'Cache-Control': 'no-cache, no-store',
      'User-Agent': 'Quran-Reader-Lite-Updater',
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} while requesting the latest release`);
  const release = await response.json();
  if (!release || typeof release !== 'object' || Array.isArray(release)) {
    throw new Error('Latest release is not a JSON object');
  }
  const version = parseVersion(typeof release.tag_name === 'string' ? release.tag_name.replace(/^v/, '') : '');
  if (!version) throw new Error('Latest release has no stable version tag');
  const url = releaseDownloadUrl(release.assets);
  if (!url) throw new Error('Latest release has no macOS DMG/ZIP asset');
  return { version: version.join('.'), url };
}

async function checkForUpdate(getWindow) {
  try {
    const latest = await fetchLatestRelease();
    const current = app.getVersion();
    const comparison = compareStableVersions(latest.version, current);
    if (comparison === null) {
      log('warn', 'Cannot compare update versions', { latest: latest.version, current });
      return;
    }
    if (comparison <= 0) return;

    const accepted = await askToUpdate(getWindow, latest.version);
    if (accepted) {
      await shell.openExternal(latest.url);
      log('info', 'Opened the macOS release asset in the browser', { version: latest.version });
    }
  } catch (error) {
    log('error', 'Update check failed', { message: error instanceof Error ? error.message : String(error) });
  }
}

function startAutoUpdates(getWindow) {
  if (started) return;
  started = true;
  if (!app.isPackaged || process.platform !== 'darwin') return;

  setTimeout(() => {
    void checkForUpdate(getWindow);
    interval = setInterval(() => void checkForUpdate(getWindow), CHECK_INTERVAL_MS);
    interval.unref?.();
  }, FIRST_CHECK_DELAY_MS).unref?.();
}

function stopAutoUpdates() {
  if (interval) clearInterval(interval);
  interval = null;
}

module.exports = { registerUpdaterResponder, startAutoUpdates, stopAutoUpdates };
