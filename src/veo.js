import fs from 'fs';
import path from 'path';
import os from 'os';
import { GeminiClient, VIDEO_MODEL } from 'gemini-unofficial-api';

export class VeoClient {
  constructor(options = {}) {
    const cookiePath = this._resolveCookiesPath(options.cookiesFile);
    this.gemini = new GeminiClient({
      cookie: options.cookie || process.env.VEO_COOKIE || process.env.GEMINI_COOKIE || process.env.COOKIE,
      cookiesFile: cookiePath,
      autoRotate: options.autoRotate ?? true,
    });
  }

  _resolveCookiesPath(specifiedPath) {
    if (specifiedPath === false) return false;
    if (specifiedPath && fs.existsSync(specifiedPath)) return specifiedPath;

    // Check common search paths
    const candidates = [
      path.resolve('cookies.json'),
      path.join(os.homedir(), '.config', 'opencode', 'cookies.json'),
      path.join(os.homedir(), '.gemini', 'cookies.json'),
      path.join(os.homedir(), 'cookies.json'),
    ];

    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
    return 'cookies.json';
  }

  get isLoggedIn() {
    return this.gemini.isLoggedIn;
  }

  async init() {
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

  async generate({ prompt, destPath = 'generated_video.mp4', timeout = 900, interval = 15, account } = {}) {
    if (!prompt) throw new Error('Missing required prompt for video generation');
    if (account !== undefined && account !== null) {
      this.gemini.useAccount(account);
    }

    const res = await this.gemini.generateVideo(prompt, {
      model: VIDEO_MODEL,
      timeout: timeout * 1000,
      interval: interval * 1000,
    });

    let savedPath = null;
    let fileSize = 0;

    if (res.ready && res.videos.length > 0 && destPath) {
      const resolved = path.resolve(destPath);
      savedPath = await this.gemini.downloadVideo(res.videos[0], resolved, { timeout: 600000 });
      fileSize = fs.existsSync(savedPath) ? fs.statSync(savedPath).size : 0;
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

  async poll({ chatId, destPath = 'generated_video.mp4', timeout = 600, interval = 15 } = {}) {
    if (!chatId) throw new Error('Missing required chatId');

    const res = await this.gemini.waitForVideo(chatId, {
      timeout: timeout * 1000,
      interval: interval * 1000,
    });

    let savedPath = null;
    let fileSize = 0;

    if (res.ready && res.videos.length > 0 && destPath) {
      const resolved = path.resolve(destPath);
      savedPath = await this.gemini.downloadVideo(res.videos[0], resolved, { timeout: 600000 });
      fileSize = fs.existsSync(savedPath) ? fs.statSync(savedPath).size : 0;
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
}
