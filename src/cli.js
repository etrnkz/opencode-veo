#!/usr/bin/env node
import path from 'path';
import { VeoClient, startMcpServer } from './index.js';

const args = process.argv.slice(2);

if (args[0] === 'mcp' || args.includes('--mcp')) {
  startMcpServer();
} else if (args.includes('--list-accounts')) {
  const veo = new VeoClient();
  console.log(JSON.stringify(veo.listAccounts(), null, 2));
} else {
  let destPath = 'generated_video.mp4';
  let promptParts = [];

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-o' || args[i] === '--output') {
      destPath = args[++i] || destPath;
    } else {
      promptParts.push(args[i]);
    }
  }

  const prompt = promptParts.join(' ').trim();
  if (!prompt) {
    console.log('Usage: opencode-veo "<video description>" [-o output.mp4]');
    console.log('       opencode-veo mcp');
    console.log('       opencode-veo --list-accounts');
    process.exit(0);
  }

  console.log(`Prompt: "${prompt}"`);
  console.log(`Output: ${destPath}`);
  console.log('Connecting to Google Veo via Gemini...\n');

  const veo = new VeoClient();
  try {
    const res = await veo.generate({ prompt, destPath });
    if (res.ready) {
      console.log(`\nSuccess! Video saved to: ${res.savedPath} (${res.fileSize} bytes)`);
    } else {
      console.log(`\nVideo generation queued. Chat ID: ${res.chatId}`);
      console.log('Use: opencode-veo --poll ' + res.chatId);
    }
  } catch (err) {
    console.error('Error generating video:', err.message);
    process.exit(1);
  }
}
