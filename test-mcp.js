const http = require('http');

const TOKEN = 'test-token';
let sessionId = null;
let sseRes = null;

console.log('🚀 MCP Server Test Client');
console.log('========================\n');

// Step 1: Establish SSE connection
console.log('1️⃣ Establishing SSE connection...');
const sseReq = http.get(
  'http://localhost:8080/mcp/sse',
  {
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Accept': 'text/event-stream'
    }
  },
  (res) => {
    sseRes = res;
    console.log('✅ SSE Connected (Status:', res.statusCode + ')');
    
    let buffer = '';
    res.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      
      // Process complete events
      for (let i = 0; i < lines.length - 1; i++) {
        const line = lines[i].trim();
        if (line.startsWith('event:')) {
          console.log('\n📨 SSE Event:', line);
        } else if (line.startsWith('data:')) {
          const data = line.substring(5).trim();
          console.log('📦 SSE Data:', data);
          
          // Extract session ID
          const match = data.match(/sessionId=([a-z0-9-]+)/);
          if (match && !sessionId) {
            sessionId = match[1];
            console.log('\n✅ Session ID:', sessionId);
            console.log('\n2️⃣ Sending test commands...\n');
            
            // Send test commands with delays
            setTimeout(() => sendInitialize(), 500);
            setTimeout(() => sendListTools(), 1500);
            setTimeout(() => sendFindPerson(), 2500);
            setTimeout(() => sendSemanticSearch(), 3500);
          }
          
          // Try to parse as JSON for responses
          try {
            if (data.startsWith('{')) {
              const json = JSON.parse(data);
              if (json.id) {
                console.log(`\n📥 Response for request #${json.id}:`);
                console.log(JSON.stringify(json.result || json.error, null, 2));
              }
            }
          } catch (e) {
            // Not JSON, that's ok
          }
        }
      }
      
      // Keep the last incomplete line in buffer
      buffer = lines[lines.length - 1];
    });
    
    res.on('end', () => {
      console.log('\n❌ SSE connection closed');
      process.exit(0);
    });
  }
);

sseReq.on('error', (err) => {
  console.error('❌ SSE connection error:', err.message);
  process.exit(1);
});

function sendCommand(method, params, id, description) {
  console.log(`\n📤 Sending: ${description} (ID: ${id})`);
  
  const body = JSON.stringify({
    jsonrpc: '2.0',
    method,
    params,
    id
  });
  
  const options = {
    hostname: 'localhost',
    port: 8080,
    path: `/mcp/sse?sessionId=${sessionId}`,
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      'Content-Length': body.length
    }
  };
  
  const req = http.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => {
      if (res.statusCode !== 200) {
        console.log(`⚠️ POST Response (${res.statusCode}):`, data);
      }
    });
  });
  
  req.on('error', (err) => {
    console.error(`❌ Error sending ${description}:`, err.message);
  });
  
  req.write(body);
  req.end();
}

function sendInitialize() {
  sendCommand('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'test-client', version: '1.0' }
  }, 1, 'Initialize');
}

function sendListTools() {
  sendCommand('tools/list', {}, 2, 'List Tools');
}

function sendFindPerson() {
  sendCommand('tools/call', {
    name: 'find_person',
    arguments: { query: 'John' }
  }, 3, 'Find Person: John');
}

function sendSemanticSearch() {
  sendCommand('tools/call', {
    name: 'semantic_search',
    arguments: { query: 'meeting', k: 3 }
  }, 4, 'Semantic Search: meeting');
}

// Keep the script running
console.log('\n⏳ Waiting for responses... (Ctrl+C to exit)\n');
process.stdin.resume();

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n👋 Shutting down...');
  if (sseRes) sseRes.destroy();
  process.exit(0);
});