#!/usr/bin/env node
import { VeoClient, startMcpServer } from './index.js';

const args = process.argv.slice(2);

const usage = () => {
  console.log('Usage: opencode-veo "<prompt>" [-o output.mp4]');
  console.log('       opencode-veo --poll <chatId> [-o output.mp4]');
  console.log('       opencode-veo --list-accounts');
  console.log('       opencode-veo mcp');
};

if (args[0] === 'mcp' || args.includes('--mcp')) {
  startMcpServer();
} else if (args.includes('--list-accounts')) {
  console.log(JSON.stringify(new VeoClient().listAccounts(), null, 2));
} else {
  let destPath = 'generated_video.mp4';
  let pollId = null;
  const promptParts = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if ((arg === '-o' || arg === '--output') && args[i + 1]) {
      destPath = args[++i];
    } else if (arg === '--poll' && args[i + 1]) {
      pollId = args[++i];
    } else {
      promptParts.push(arg);
    }
  }

  const prompt = promptParts.join(' ').trim();
  if (!pollId && !prompt) {
    usage();
    process.exit(0);
  }

  const veo = new VeoClient();
  try {
    const res = pollId
      ? await veo.poll({ chatId: pollId, destPath })
      : await veo.generate({ prompt, destPath });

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
