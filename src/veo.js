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

function resolveCookiesPath(specified) {
  if (specified === false) return false;
  if (specified && fs.existsSync(specified)) return specified;
  for (const getPath of COOKIE_PATHS) {
    const candidate = getPath();
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'cookies.json';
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

    if (res.ready && res.videos.length > 0 && destPath) {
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
      videos: res.videos,
      savedPath,
      fileSize,
    };
  }

  async generate({ prompt, destPath = 'generated_video.mp4', timeout = 900, interval = 15, account } = {}) {
    if (!prompt) throw new Error('Missing prompt');
    if (account !== undefined && account !== null) {
      this.gemini.useAccount(account);
    }

    const res = await this.gemini.generateVideo(prompt, {
      model: VIDEO_MODEL,
      timeout: timeout * 1000,
      interval: interval * 1000,
    });

    return this._finalize(res, destPath);
  }

  async poll({ chatId, destPath = 'generated_video.mp4', timeout = 600, interval = 15 } = {}) {
    if (!chatId) throw new Error('Missing chatId');

    const res = await this.gemini.waitForVideo(chatId, {
      timeout: timeout * 1000,
      interval: interval * 1000,
    });

    return this._finalize(res, destPath);
  }
}
