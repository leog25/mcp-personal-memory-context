import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';

import { findPerson, getProfile, rememberNote, semanticSearch } from './svc';

function auth(req: express.Request, res: express.Response, next: express.NextFunction) {
  console.log(`Auth check - Method: ${req.method}, Path: ${req.path}`);
  console.log('Auth check - Headers:', JSON.stringify(req.headers, null, 2));
  console.log('Auth check - Query:', JSON.stringify(req.query, null, 2));
  
  // Try Authorization header first
  const authHdr = req.headers['authorization'] || '';
  let token = authHdr.startsWith('Bearer ') ? authHdr.slice(7) : '';
  
  // Try custom token header
  if (!token) {
    token = req.headers['token'] as string || '';
  }
  
  // Fallback to query parameter
  if (!token) {
    token = req.query.token as string || '';
  }
  
  console.log('Auth check - Extracted token:', token);
  console.log('Auth check - Expected token:', process.env.AUTH_TOKEN);
  
  if (!token || token !== process.env.AUTH_TOKEN) {
    console.log('Auth failed');
    return res.status(401).json({ error: 'Unauthorized' });
  }
  console.log('Auth success');
  next();
}

async function main() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => res.json({ ok: true }));

  // Handle root MCP requests (Cursor seems to connect here)
  app.all('/', auth, async (req, res) => {
    try {
      console.log(`Root ${req.method} request - establishing connection...`);
      
      // Create transport with proper SSE configuration
      const transport = new SSEServerTransport('/', res);
      
      console.log('SSE transport created with sessionId:', transport.sessionId);
      
      // Store transport by its session ID 
      sessions.set(transport.sessionId, transport);
      console.log('Transport stored in sessions. Total sessions:', sessions.size);
      
      // Connect the server to this transport
      console.log('Connecting server to transport...');
      await server.connect(transport);
      console.log('Server connected to transport successfully');
      
      // Handle connection cleanup
      req.on('close', () => {
        console.log('SSE connection closed for session:', transport.sessionId);
        sessions.delete(transport.sessionId);
        transport.close().catch(console.error);
      });
      
      req.on('error', (error) => {
        console.error('SSE request error:', error);
        sessions.delete(transport.sessionId);
        transport.close().catch(console.error);
      });
      
    } catch (error) {
      console.error('SSE connection error:', error);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to establish SSE connection' });
      }
    }
  });

  const server = new McpServer({
    name: 'mcp-memory',
    version: '1.0.0'
  });

  console.log('Registering MCP tools...');

  server.registerTool(
    'find_person',
    {
      title: 'Find Person',
      description: 'Lookup a person (employee, user, or client) by name, email, or org.',
      inputSchema: {
        query: z.string().min(2).describe('Search query for name, email, or organization')
      }
    },
    async ({ query }) => {
      const result = await findPerson(query);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2)
          }
        ]
      };
    }
  );
  console.log('Registered tool: find_person');

  server.registerTool(
    'get_profile',
    {
      title: 'Get Profile',
      description: 'Get a normalized profile by entityId with key attributes and recent notes.',
      inputSchema: {
        entityId: z.string().describe('The entity ID to retrieve')
      }
    },
    async ({ entityId }) => {
      const result = await getProfile(entityId);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2)
          }
        ]
      };
    }
  );
  console.log('Registered tool: get_profile');

  server.registerTool(
    'remember_note',
    {
      title: 'Remember Note',
      description: 'Attach a note to an entity and index it semantically.',
      inputSchema: {
        entityId: z.string().describe('The entity ID to attach the note to'),
        text: z.string().min(2).describe('The note text to remember')
      }
    },
    async ({ entityId, text }) => {
      const result = await rememberNote(entityId, text);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2)
          }
        ]
      };
    }
  );
  console.log('Registered tool: remember_note');

  server.registerTool(
    'semantic_search',
    {
      title: 'Semantic Search',
      description: 'Semantic search across memory notes, returning top-k matches with attributions.',
      inputSchema: {
        query: z.string().min(2).describe('Search query'),
        k: z.number().int().min(1).max(20).default(5).describe('Number of results to return')
      }
    },
    async ({ query, k }) => {
      const result = await semanticSearch(query, k || 5);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2)
          }
        ]
      };
    }
  );
  console.log('Registered tool: semantic_search');
  console.log('All 4 MCP tools registered successfully');

  // Store active transports by session ID
  const sessions = new Map<string, SSEServerTransport>();

  // Handle SSE GET requests
  app.get('/mcp/sse', auth, async (req, res) => {
    try {
      console.log('SSE GET request - establishing connection...');
      
      const transport = new SSEServerTransport('/mcp/sse', res);
      
      console.log('SSE transport created with sessionId:', transport.sessionId);
      sessions.set(transport.sessionId, transport);
      console.log('Transport stored in sessions. Total sessions:', sessions.size);
      
      console.log('Connecting server to transport...');
      await server.connect(transport);
      console.log('Server connected to transport successfully');
      
      req.on('close', () => {
        console.log('SSE connection closed for session:', transport.sessionId);
        sessions.delete(transport.sessionId);
        transport.close().catch(console.error);
      });
      
      req.on('error', (error) => {
        console.error('SSE request error:', error);
        sessions.delete(transport.sessionId);
        transport.close().catch(console.error);
      });
      
    } catch (error) {
      console.error('SSE connection error:', error);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to establish SSE connection' });
      }
    }
  });

  // Handle MCP POST requests (messages to existing sessions)
  app.post('/mcp/sse', auth, async (req, res) => {
    try {
      const sessionId = req.query.sessionId as string;
      console.log('MCP POST request - sessionId:', sessionId);
      console.log('POST body:', JSON.stringify(req.body, null, 2));
      
      if (!sessionId) {
        console.log('No sessionId provided, creating new session and handling message immediately');
        // No sessionId provided, create a new transport and handle message immediately (Cursor flow)
        const transport = new SSEServerTransport('/mcp/sse', res);
        sessions.set(transport.sessionId, transport);
        await server.connect(transport);
        console.log('Created new session:', transport.sessionId, 'handling message...');
        
        // Handle the message immediately in the new session
        try {
          await transport.handlePostMessage(req as any, res, req.body);
          console.log('Message processed successfully in new session');
        } catch (msgError) {
          console.error('Error processing message in new session:', msgError);
          throw msgError;
        }
        return;
      }
      
      // Look for existing session
      const transport = sessions.get(sessionId);
      if (!transport) {
        console.log('Session not found:', sessionId);
        console.log('Available sessions:', Array.from(sessions.keys()));
        return res.status(400).json({ error: 'Session not found. Please establish SSE connection first.' });
      }
      
      console.log('Found existing session, processing message...');
      
      // Use the existing transport to handle the message
      try {
        await transport.handlePostMessage(req as any, res, req.body);
        console.log('Message processed successfully');
      } catch (msgError) {
        console.error('Error processing message:', msgError);
        throw msgError;
      }
      
    } catch (error) {
      console.error('MCP POST error:', error);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to process MCP message' });
      }
    }
  });

  const port = Number(process.env.PORT || 8080);
  app.listen(port, () => console.log(`MCP SSE listening on :${port}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});