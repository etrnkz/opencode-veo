import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GeminiClient, VIDEO_MODEL } from '@etrnkz/gemini-api';

const COOKIE_PATHS = [
  () => path.resolve('cookies.json'),
  () => path.join(os.homedir(), '.config', 'opencode', 'cookies.json'),
  () => path.join(os.homedir(), '.gemini', 'cookies.json'),
  () => path.join(os.homedir(), 'cookies.json'),
];

const DOWNLOAD_TIMEOUT_MS = 600_000;
const MAX_TIMEOUT_MS = 2_147_483_647;

function resolveCookiesPath(specified) {
  if (specified === false) return false;
  if (typeof specified === 'string' && specified.length > 0) {
    if (!fs.existsSync(specified)) {
      throw new Error(`Cookies file not found: ${specified}`);
    }
    return specified;
  }
  for (const getPath of COOKIE_PATHS) {
    const candidate = getPath();
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'cookies.json';
}

function assertNonEmptyString(value, field) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Invalid or missing ${field}`);
  }
  return value.trim();
}

function assertPositiveSeconds(value, field) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value * 1000 > MAX_TIMEOUT_MS
  ) {
    throw new Error(`Invalid ${field}: expected a positive number <= ${Math.floor(MAX_TIMEOUT_MS / 1000)}`);
  }
  return value;
}

function assertAccount(value) {
  if ((typeof value !== 'string' && typeof value !== 'number') || String(value).trim() === '') {
    throw new Error('Invalid or missing account');
  }
  return value;
}

function normalizeError(err) {
  const msg = err?.message || String(err);
  if (/login\(cookie\)/i.test(msg)) {
    return new Error('Authentication required. Add cookies.json or set VEO_COOKIE.');
  }
  return err instanceof Error ? err : new Error(msg);
}

export class VeoClient {
  constructor(options = {}) {
    this.gemini = new GeminiClient({
      cookie: options.cookie || process.env.VEO_COOKIE || process.env.GEMINI_COOKIE || process.env.COOKIE,
      cookiesFile: resolveCookiesPath(options.cookiesFile),
      autoRotate: options.autoRotate ?? true,
    });
  }

  get isLoggedIn() {
    return this.gemini.isLoggedIn;
  }

  init() {
    return this.gemini.init();
  }

  listAccounts() {
    return this.gemini.listAccounts();
  }

  useAccount(nameOrIndex) {
    return this.gemini.useAccount(nameOrIndex);
  }

  rotateAccount() {
    return this.gemini.rotateAccount();
  }

  async _finalize(res, destPath) {
    let savedPath = null;
    let fileSize = 0;

    if (res.ready && res.videos?.length > 0 && destPath) {
      savedPath = await this.gemini.downloadVideo(res.videos[0], path.resolve(destPath), {
        timeout: DOWNLOAD_TIMEOUT_MS,
      });
      if (savedPath && fs.existsSync(savedPath)) {
        fileSize = fs.statSync(savedPath).size;
      }
    }

    return {
      ready: res.ready,
      chatId: res.chatId,
      text: res.text,
      videos: res.videos || [],
      savedPath,
      fileSize,
    };
  }

  async generate({ prompt, destPath = 'generated_video.mp4', timeout = 900, interval = 15, account } = {}) {
    const cleanPrompt = assertNonEmptyString(prompt, 'prompt');
    const timeoutSec = assertPositiveSeconds(timeout, 'timeout');
    const intervalSec = assertPositiveSeconds(interval, 'interval');

    if (account !== undefined && account !== null) {
      assertAccount(account);
      if (this.gemini.listAccounts().length === 0) {
        throw new Error('Authentication required. Add cookies.json or set VEO_COOKIE.');
      }
      this.gemini.useAccount(account);
    }

    try {
      const res = await this.gemini.generateVideo(cleanPrompt, {
        model: VIDEO_MODEL,
        timeout: timeoutSec * 1000,
        interval: intervalSec * 1000,
      });
      return await this._finalize(res, destPath);
    } catch (err) {
      throw normalizeError(err);
    }
  }

  async poll({ chatId, destPath = 'generated_video.mp4', timeout = 600, interval = 15 } = {}) {
    const cleanChatId = assertNonEmptyString(chatId, 'chatId');
    const timeoutSec = assertPositiveSeconds(timeout, 'timeout');
    const intervalSec = assertPositiveSeconds(interval, 'interval');

    try {
      const res = await this.gemini.waitForVideo(cleanChatId, {
        timeout: timeoutSec * 1000,
        interval: intervalSec * 1000,
      });
      return await this._finalize(res, destPath);
    } catch (err) {
      throw normalizeError(err);
    }
  }
}
