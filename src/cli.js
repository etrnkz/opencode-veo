#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const hasHeaderFlag =
  process.execArgv.some((a) => a.includes('max-http-header-size')) ||
  (process.env.NODE_OPTIONS || '').includes('max-http-header-size') ||
  process.env.OPENCODE_VEO_HEADER_SIZE_SET === '1';

if (!hasHeaderFlag) {
  const res = spawnSync(
    process.execPath,
    ['--max-http-header-size=65536', ...process.argv.slice(1)],
    { stdio: 'inherit', env: { ...process.env, OPENCODE_VEO_HEADER_SIZE_SET: '1' } }
  );
  process.exit(res.status ?? 1);
}

const { VeoClient, startMcpServer } = await import('./index.js');

const require = createRequire(import.meta.url);
const { version } = require('../package.json');
const MAX_TIMEOUT_SEC = Math.floor(2_147_483_647 / 1000);

const usage = (stream = console.log) => {
  stream('Usage: opencode-veo "<prompt>" [-o output.mp4] [-t seconds] [-a account]');
  stream('       opencode-veo --poll <chatId> [-o output.mp4] [-t seconds]');
  stream('       opencode-veo --list-accounts');
  stream('       opencode-veo mcp');
  stream('       opencode-veo --help | --version');
};

const readValue = (args, i, flag, inlineValue, allowLeadingDash = false) => {
  const next = inlineValue !== undefined ? inlineValue : args[i + 1];
  if (next === undefined || next.trim() === '' || (!allowLeadingDash && next.startsWith('-'))) {
    throw new Error(`Missing value for ${flag}`);
  }
  return { value: next, consumed: inlineValue === undefined ? 1 : 0 };
};

const parseTimeout = (raw) => {
  if (!/^-?\d+(\.\d+)?$/.test(raw.trim())) {
    throw new Error(`Invalid timeout: ${raw}`);
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0 || num > MAX_TIMEOUT_SEC) {
    throw new Error(`Invalid timeout: ${raw} (must be > 0 and <= ${MAX_TIMEOUT_SEC})`);
  }
  return num;
};

function parseArgs(args) {
  const opts = { destPath: 'generated_video.mp4', pollId: null, timeout: undefined, account: undefined };
  const promptParts = [];
  let hasActionFlag = false;
  let stopFlags = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (stopFlags) {
      promptParts.push(arg);
      continue;
    }
    if (arg === '--') {
      stopFlags = true;
      continue;
    }

    let flag = arg;
    let inlineValue;
    if (arg.startsWith('--') && arg.includes('=')) {
      const eq = arg.indexOf('=');
      flag = arg.slice(0, eq);
      inlineValue = arg.slice(eq + 1);
    }

    if (flag === '-h' || flag === '--help') {
      return { action: 'help' };
    } else if (flag === '-v' || flag === '--version') {
      if (args.length > 1) throw new Error(`Unexpected argument for ${flag}`);
      return { action: 'version' };
    } else if (flag === '--list-accounts') {
      if (args.length > 1) throw new Error(`Unexpected argument for ${flag}`);
      return { action: 'list' };
    } else if (flag === '--mcp') {
      if (args.length > 1) throw new Error(`Unexpected argument for ${flag}`);
      return { action: 'mcp' };
    } else if (flag === '-o' || flag === '--output') {
      const r = readValue(args, i, flag, inlineValue);
      opts.destPath = r.value;
      i += r.consumed;
      hasActionFlag = true;
    } else if (flag === '--poll') {
      if (opts.pollId) throw new Error('Duplicate --poll flag');
      const r = readValue(args, i, flag, inlineValue);
      opts.pollId = r.value;
      i += r.consumed;
    } else if (flag === '-t' || flag === '--timeout') {
      const r = readValue(args, i, flag, inlineValue, true);
      opts.timeout = parseTimeout(r.value);
      i += r.consumed;
      hasActionFlag = true;
    } else if (flag === '-a' || flag === '--account') {
      const r = readValue(args, i, flag, inlineValue);
      opts.account = r.value;
      i += r.consumed;
      hasActionFlag = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown flag: ${arg}`);
    } else {
      promptParts.push(arg);
    }
  }

  if (opts.pollId) {
    if (promptParts.length > 0) throw new Error('Cannot combine --poll with a prompt');
    if (opts.account !== undefined) throw new Error('Cannot combine --poll with --account');
    return { action: 'poll', ...opts };
  }
  const prompt = promptParts.join(' ').trim();
  if (!prompt) {
    if (hasActionFlag) throw new Error('Missing prompt');
    return { action: 'help' };
  }
  return { action: 'generate', prompt, ...opts };
}

const rawArgs = process.argv.slice(2);
if (rawArgs[0] === 'mcp') {
  if (rawArgs.length === 1) {
    startMcpServer();
  } else if (rawArgs.length === 2 && (rawArgs[1] === '--help' || rawArgs[1] === '-h')) {
    usage();
    process.exit(0);
  } else {
    console.error(`Error: Unexpected argument for mcp: ${rawArgs.slice(1).join(' ')}`);
    usage(console.error);
    process.exit(1);
  }
} else {
  let cmd;
  try {
    cmd = parseArgs(rawArgs);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    usage(console.error);
    process.exit(1);
  }

  if (cmd.action === 'help') {
    usage();
    process.exit(0);
  } else if (cmd.action === 'version') {
    console.log(version);
    process.exit(0);
  } else if (cmd.action === 'mcp') {
    startMcpServer();
  } else if (cmd.action === 'list') {
    try {
      console.log(JSON.stringify(new VeoClient().listAccounts(), null, 2));
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    }
  } else {
    try {
      const veo = new VeoClient();
      const res =
        cmd.action === 'poll'
          ? await veo.poll({ chatId: cmd.pollId, destPath: cmd.destPath, timeout: cmd.timeout })
          : await veo.generate({
              prompt: cmd.prompt,
              destPath: cmd.destPath,
              timeout: cmd.timeout,
              account: cmd.account,
            });

      if (res.ready) {
        console.log(`Saved: ${res.savedPath} (${res.fileSize} bytes)`);
      } else {
        console.log(`Queued. Chat ID: ${res.chatId}`);
        console.log(`Poll: opencode-veo --poll ${res.chatId}`);
      }
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    }
  }
}
