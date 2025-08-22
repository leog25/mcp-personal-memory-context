// Test using STDIO transport instead of SSE for simpler testing
const { spawn } = require('child_process');

console.log('Starting MCP server with STDIO transport...\n');

// Start the server with stdio transport
const server = spawn('node', ['-e', `
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');

async function main() {
  const server = new McpServer({
    name: 'mcp-memory',
    version: '1.0.0'
  });

  server.registerTool(
    'echo',
    {
      title: 'Echo Test',
      description: 'Echo back the input',
      inputSchema: {
        message: z.string().describe('Message to echo')
      }
    },
    async ({ message }) => ({
      content: [
        { type: 'text', text: 'Echo: ' + message }
      ]
    })
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Server started on STDIO');
}

main().catch(console.error);
`]);

// Handle server stderr (logs)
server.stderr.on('data', (data) => {
  console.log('Server log:', data.toString().trim());
});

// Handle server stdout (MCP messages)
server.stdout.on('data', (data) => {
  console.log('Server response:', data.toString());
});

// Send test messages
setTimeout(() => {
  console.log('\nSending initialize...');
  server.stdin.write(JSON.stringify({
    jsonrpc: '2.0',
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0' }
    },
    id: 1
  }) + '\n');
}, 1000);

setTimeout(() => {
  console.log('\nSending tools/list...');
  server.stdin.write(JSON.stringify({
    jsonrpc: '2.0',
    method: 'tools/list',
    params: {},
    id: 2
  }) + '\n');
}, 2000);

setTimeout(() => {
  console.log('\nSending echo tool call...');
  server.stdin.write(JSON.stringify({
    jsonrpc: '2.0',
    method: 'tools/call',
    params: {
      name: 'echo',
      arguments: { message: 'Hello MCP!' }
    },
    id: 3
  }) + '\n');
}, 3000);

setTimeout(() => {
  console.log('\nTest complete!');
  server.kill();
  process.exit(0);
}, 5000);