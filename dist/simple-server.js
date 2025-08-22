"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const http_1 = require("http");
const mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
const sse_js_1 = require("@modelcontextprotocol/sdk/server/sse.js");
const zod_1 = require("zod");
const svc_1 = require("./svc");
const AUTH_TOKEN = process.env.AUTH_TOKEN || 'test-token';
async function main() {
    const server = new mcp_js_1.McpServer({
        name: 'mcp-memory',
        version: '1.0.0'
    });
    // Register tools
    server.registerTool('find_person', {
        title: 'Find Person',
        description: 'Lookup a person by name, email, or org.',
        inputSchema: {
            query: zod_1.z.string().min(2).describe('Search query')
        }
    }, async ({ query }) => ({
        content: [
            { type: 'text', text: JSON.stringify(await (0, svc_1.findPerson)(query), null, 2) }
        ]
    }));
    server.registerTool('get_profile', {
        title: 'Get Profile',
        description: 'Get a profile by entityId.',
        inputSchema: {
            entityId: zod_1.z.string().describe('Entity ID')
        }
    }, async ({ entityId }) => ({
        content: [
            { type: 'text', text: JSON.stringify(await (0, svc_1.getProfile)(entityId), null, 2) }
        ]
    }));
    server.registerTool('remember_note', {
        title: 'Remember Note',
        description: 'Attach a note to an entity.',
        inputSchema: {
            entityId: zod_1.z.string().describe('Entity ID'),
            text: zod_1.z.string().min(2).describe('Note text')
        }
    }, async ({ entityId, text }) => ({
        content: [
            { type: 'text', text: JSON.stringify(await (0, svc_1.rememberNote)(entityId, text), null, 2) }
        ]
    }));
    server.registerTool('semantic_search', {
        title: 'Semantic Search',
        description: 'Search notes semantically.',
        inputSchema: {
            query: zod_1.z.string().min(2).describe('Search query'),
            k: zod_1.z.number().int().min(1).max(20).default(5).describe('Number of results')
        }
    }, async ({ query, k }) => ({
        content: [
            { type: 'text', text: JSON.stringify(await (0, svc_1.semanticSearch)(query, k || 5), null, 2) }
        ]
    }));
    // Create HTTP server that handles both SSE and POST
    const httpServer = (0, http_1.createServer)(async (req, res) => {
        // CORS headers
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        if (req.method === 'OPTIONS') {
            res.writeHead(200);
            res.end();
            return;
        }
        // Check auth
        const auth = req.headers.authorization;
        if (!auth || !auth.startsWith('Bearer ') || auth.slice(7) !== AUTH_TOKEN) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Unauthorized' }));
            return;
        }
        const url = new URL(req.url, `http://${req.headers.host}`);
        if (url.pathname === '/health') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
            return;
        }
        if (url.pathname === '/mcp/sse') {
            const transport = new sse_js_1.SSEServerTransport('/mcp/sse', res);
            if (req.method === 'GET') {
                console.log('New SSE connection');
                await transport.start();
                await server.connect(transport);
                // Keep connection alive
                const keepAlive = setInterval(() => {
                    res.write(': keepalive\n\n');
                }, 15000);
                req.on('close', () => {
                    console.log('SSE connection closed');
                    clearInterval(keepAlive);
                    transport.close();
                });
            }
            else if (req.method === 'POST') {
                // Collect body
                let body = '';
                req.on('data', chunk => body += chunk);
                req.on('end', async () => {
                    try {
                        const parsed = JSON.parse(body);
                        await transport.handlePostMessage(req, res, parsed);
                    }
                    catch (error) {
                        res.writeHead(400, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ error: 'Invalid JSON' }));
                    }
                });
            }
            else {
                res.writeHead(405);
                res.end();
            }
        }
        else {
            res.writeHead(404);
            res.end();
        }
    });
    const port = Number(process.env.PORT || 8080);
    httpServer.listen(port, () => {
        console.log(`MCP SSE server listening on :${port}`);
    });
}
main().catch(console.error);
//# sourceMappingURL=simple-server.js.map