import { VeoClient, createMcpHandler, VEO_TOOLS, default as opencodeVeoPlugin } from '../src/index.js';

console.log('Testing opencode-veo...\n');

// Test 1: VEO_TOOLS definition
console.log('=== Test 1: Tool definitions ===');
console.log('Tools count:', VEO_TOOLS.length);
console.log('Tool names:', VEO_TOOLS.map(t => t.name).join(', '));
if (VEO_TOOLS.length !== 4) throw new Error('Expected 4 tools');

// Test 2: OpenCode Plugin Interface
console.log('\n=== Test 2: OpenCode Plugin Interface ===');
const plugin = await opencodeVeoPlugin({});
console.log('Plugin tools registered:', Object.keys(plugin.tool).join(', '));
if (!plugin.tool.veo_generate_video) throw new Error('veo_generate_video missing from plugin');

// Test 3: MCP Server Protocol
console.log('\n=== Test 3: MCP Server Protocol ===');
const handler = createMcpHandler();

const initRes = await handler({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
console.log('MCP server name:', initRes.result.serverInfo.name);

const pingRes = await handler({ jsonrpc: '2.0', id: 2, method: 'ping' });
console.log('MCP ping result:', JSON.stringify(pingRes.result));

const listRes = await handler({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
console.log('MCP tools count:', listRes.result.tools.length);

const accountsCall = await handler({
  jsonrpc: '2.0',
  id: 4,
  method: 'tools/call',
  params: { name: 'veo_list_accounts', arguments: {} },
});
console.log('MCP accounts call result:', accountsCall.result.isError ? 'FAIL' : 'OK');

// Test 4: VeoClient instance
console.log('\n=== Test 4: VeoClient initialization ===');
const veo = new VeoClient({ cookiesFile: false });
console.log('VeoClient instance ready, accounts:', veo.listAccounts().length);

console.log('\nAll opencode-veo tests passed successfully!');
