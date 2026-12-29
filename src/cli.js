#!/usr/bin/env node
import { createRequire } from 'node:module';
import { VeoClient, startMcpServer } from './index.js';

const require = createRequire(import.meta.url);
const { version } = require('../package.json');

const usage = () => {
  console.log('Usage: opencode-veo "<prompt>" [-o output.mp4] [-t seconds] [-a account]');
  console.log('       opencode-veo --poll <chatId> [-o output.mp4] [-t seconds]');
  console.log('       opencode-veo --list-accounts');
  console.log('       opencode-veo mcp');
  console.log('       opencode-veo --help | --version');
};

const readValue = (args, i, flag) => {
  const next = args[i + 1];
  if (!next || next.startsWith('-')) {
    throw new Error(`Missing value for ${flag}`);
  }
  return next;
};

function parseArgs(args) {
  const opts = { destPath: 'generated_video.mp4', pollId: null, timeout: undefined, account: undefined };
  const promptParts = [];
  let stopFlags = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (stopFlags) {
      promptParts.push(arg);
      continue;
    }
    if (arg === '--') {
      stopFlags = true;
    } else if (arg === '-h' || arg === '--help') {
      return { action: 'help' };
    } else if (arg === '-v' || arg === '--version') {
      return { action: 'version' };
    } else if (arg === '--list-accounts') {
      return { action: 'list' };
    } else if (arg === '--mcp') {
      return { action: 'mcp' };
    } else if (arg === '-o' || arg === '--output') {
      opts.destPath = readValue(args, i++, arg);
    } else if (arg === '--poll') {
      opts.pollId = readValue(args, i++, arg);
    } else if (arg === '-t' || arg === '--timeout') {
      const raw = readValue(args, i++, arg);
      const num = Number(raw);
      if (!Number.isFinite(num) || num <= 0) {
        throw new Error(`Invalid timeout: ${raw}`);
      }
      opts.timeout = num;
    } else if (arg === '-a' || arg === '--account') {
      opts.account = readValue(args, i++, arg);
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown flag: ${arg}`);
    } else {
      promptParts.push(arg);
    }
  }

  if (opts.pollId) return { action: 'poll', ...opts };
  const prompt = promptParts.join(' ').trim();
  if (!prompt) return { action: 'help' };
  return { action: 'generate', prompt, ...opts };
}

const rawArgs = process.argv.slice(2);
if (rawArgs[0] === 'mcp') {
  startMcpServer();
} else {
  let cmd;
  try {
    cmd = parseArgs(rawArgs);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    usage();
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
    console.log(JSON.stringify(new VeoClient().listAccounts(), null, 2));
  } else {
    const veo = new VeoClient();
    try {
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
