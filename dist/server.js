"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const zod_1 = require("zod");
const mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
const sse_js_1 = require("@modelcontextprotocol/sdk/server/sse.js");
const svc_1 = require("./svc");
function auth(req, res, next) {
    console.log('Auth check - Headers:', JSON.stringify(req.headers, null, 2));
    console.log('Auth check - Query:', JSON.stringify(req.query, null, 2));
    // Try header auth first
    const hdr = req.headers['authorization'] || '';
    let token = hdr.startsWith('Bearer ') ? hdr.slice(7) : '';
    // Fallback to query parameter
    if (!token) {
        token = req.query.token || '';
    }
    console.log('Auth check - Extracted token:', token);
    console.log('Auth check - Expected token:', process.env.AUTH_TOKEN);
    if (!token || token !== process.env.AUTH_TOKEN) {
        console.log('Auth failed - token mismatch');
        return res.status(401).json({ error: 'Unauthorized' });
    }
    console.log('Auth success');
    next();
}
async function main() {
    const app = (0, express_1.default)();
    app.use((0, cors_1.default)());
    app.use(express_1.default.json());
    app.get('/health', (_req, res) => res.json({ ok: true }));
    const server = new mcp_js_1.McpServer({
        name: 'mcp-memory',
        version: '1.0.0'
    });
    server.registerTool('find_person', {
        title: 'Find Person',
        description: 'Lookup a person (employee, user, or client) by name, email, or org.',
        inputSchema: {
            query: zod_1.z.string().min(2).describe('Search query for name, email, or organization')
        }
    }, async ({ query }) => {
        const result = await (0, svc_1.findPerson)(query);
        return {
            content: [
                {
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }
            ]
        };
    });
    server.registerTool('get_profile', {
        title: 'Get Profile',
        description: 'Get a normalized profile by entityId with key attributes and recent notes.',
        inputSchema: {
            entityId: zod_1.z.string().describe('The entity ID to retrieve')
        }
    }, async ({ entityId }) => {
        const result = await (0, svc_1.getProfile)(entityId);
        return {
            content: [
                {
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }
            ]
        };
    });
    server.registerTool('remember_note', {
        title: 'Remember Note',
        description: 'Attach a note to an entity and index it semantically.',
        inputSchema: {
            entityId: zod_1.z.string().describe('The entity ID to attach the note to'),
            text: zod_1.z.string().min(2).describe('The note text to remember')
        }
    }, async ({ entityId, text }) => {
        const result = await (0, svc_1.rememberNote)(entityId, text);
        return {
            content: [
                {
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }
            ]
        };
    });
    server.registerTool('semantic_search', {
        title: 'Semantic Search',
        description: 'Semantic search across memory notes, returning top-k matches with attributions.',
        inputSchema: {
            query: zod_1.z.string().min(2).describe('Search query'),
            k: zod_1.z.number().int().min(1).max(20).default(5).describe('Number of results to return')
        }
    }, async ({ query, k }) => {
        const result = await (0, svc_1.semanticSearch)(query, k || 5);
        return {
            content: [
                {
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }
            ]
        };
    });
    // Store active transports by session ID
    const sessions = new Map();
    // Handle SSE GET requests
    app.get('/mcp/sse', auth, async (req, res) => {
        try {
            const transport = new sse_js_1.SSEServerTransport('/mcp/sse', res);
            // Store transport by its session ID (available after construction)
            sessions.set(transport.sessionId, transport);
            // Connect the server to this transport (this calls start() automatically)
            await server.connect(transport);
            req.on('close', () => {
                sessions.delete(transport.sessionId);
                transport.close().catch(console.error);
            });
        }
        catch (error) {
            console.error('SSE connection error:', error);
            if (!res.headersSent) {
                res.status(500).json({ error: 'Failed to establish SSE connection' });
            }
        }
    });
    // Handle POST requests for messages
    app.post('/mcp/sse', auth, async (req, res) => {
        try {
            const sessionId = req.query.sessionId;
            const transport = sessions.get(sessionId);
            if (!transport) {
                return res.status(400).json({ error: 'Invalid session' });
            }
            // Use the transport's handlePostMessage method
            await transport.handlePostMessage(req, res, req.body);
        }
        catch (error) {
            console.error('Error handling POST message:', error);
            res.status(500).json({ error: 'Failed to process message' });
        }
    });
    const port = Number(process.env.PORT || 8080);
    app.listen(port, () => console.log(`MCP SSE listening on :${port}`));
}
main().catch((e) => {
    console.error(e);
    process.exit(1);
});
//# sourceMappingURL=server.js.map