"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.findPerson = findPerson;
exports.getProfile = getProfile;
exports.rememberNote = rememberNote;
exports.semanticSearch = semanticSearch;
exports.getSecretValue = getSecretValue;
const pg_1 = require("pg");
const axios_1 = __importDefault(require("axios"));
const client_bedrock_runtime_1 = require("@aws-sdk/client-bedrock-runtime");
const client_secrets_manager_1 = require("@aws-sdk/client-secrets-manager");
const pool = new pg_1.Pool({ connectionString: process.env.PG_URL });
const OS_URL = process.env.OPENSEARCH_URL;
const OS_INDEX = process.env.OPENSEARCH_INDEX;
const bedrockClient = new client_bedrock_runtime_1.BedrockRuntimeClient({
    region: process.env.BEDROCK_REGION || 'us-east-1',
    credentials: process.env.AWS_PROFILE ? undefined : undefined
});
const secretsClient = new client_secrets_manager_1.SecretsManagerClient({
    region: process.env.BEDROCK_REGION || 'us-east-1'
});
async function findPerson(query) {
    const client = await pool.connect();
    try {
        const { rows } = await client.query(`SELECT entity_id, kind, display_name, email, org
       FROM entity
       WHERE (display_name ILIKE $1 OR email ILIKE $1 OR org ILIKE $1)
       LIMIT 20`, [`%${query}%`]);
        return {
            streamable: rows.map(r => ({
                label: `${r.display_name} <${r.email || 'no-email'}>`
            })),
            full: rows
        };
    }
    catch (error) {
        console.error('Error in findPerson:', error);
        throw error;
    }
    finally {
        client.release();
    }
}
async function getProfile(entityId) {
    const client = await pool.connect();
    try {
        const { rows } = await client.query(`SELECT e.entity_id, e.kind, e.display_name, e.email, e.org, e.attributes,
         (SELECT json_agg(n ORDER BY created_at DESC) 
          FROM (SELECT * FROM note WHERE entity_id = e.entity_id ORDER BY created_at DESC LIMIT 10) n
         ) as notes
       FROM entity e 
       WHERE e.entity_id = $1`, [entityId]);
        return rows[0] || null;
    }
    finally {
        client.release();
    }
}
async function rememberNote(entityId, text) {
    const client = await pool.connect();
    const emb = await embedWithBedrock(text);
    try {
        await client.query('BEGIN');
        const { rows } = await client.query(`INSERT INTO note(note_id, entity_id, text, embedding_dim, created_at)
       VALUES (gen_random_uuid(), $1, $2, $3, NOW())
       RETURNING note_id`, [entityId, text, emb.length]);
        const noteId = rows[0].note_id;
        if (OS_URL && OS_URL !== 'https://your-dev-os:443') {
            try {
                await axios_1.default.post(`${OS_URL}/${OS_INDEX}/_doc/${noteId}`, {
                    entity_id: entityId,
                    text,
                    vector: emb,
                    ts: new Date().toISOString()
                }, {
                    auth: await getOSAuth(),
                    headers: { 'Content-Type': 'application/json' }
                });
            }
            catch (osError) {
                console.warn('OpenSearch indexing failed:', osError);
            }
        }
        await client.query('COMMIT');
        return { ok: true, noteId };
    }
    catch (e) {
        await client.query('ROLLBACK');
        throw e;
    }
    finally {
        client.release();
    }
}
async function semanticSearch(query, k) {
    if (!OS_URL || OS_URL === 'https://your-dev-os:443') {
        const client = await pool.connect();
        try {
            const { rows } = await client.query(`SELECT n.note_id, n.entity_id, n.text, n.created_at,
                e.display_name, e.email, e.org
         FROM note n
         JOIN entity e ON n.entity_id = e.entity_id
         WHERE n.text ILIKE $1
         ORDER BY n.created_at DESC
         LIMIT $2`, [`%${query}%`, k]);
            return rows.map(r => ({
                id: r.note_id,
                entity_id: r.entity_id,
                text: r.text,
                display_name: r.display_name,
                email: r.email,
                score: 0.5
            }));
        }
        finally {
            client.release();
        }
    }
    const emb = await embedWithBedrock(query);
    const searchQuery = {
        size: k,
        query: {
            knn: {
                vector: {
                    vector: emb,
                    k: k
                }
            }
        }
    };
    try {
        const { data } = await axios_1.default.post(`${OS_URL}/${OS_INDEX}/_search`, searchQuery, {
            auth: await getOSAuth(),
            headers: { 'Content-Type': 'application/json' }
        });
        return (data.hits?.hits || []).map((h) => ({
            id: h._id,
            score: h._score,
            ...h._source
        }));
    }
    catch (error) {
        console.error('OpenSearch search failed:', error);
        return [];
    }
}
async function getOSAuth() {
    if (process.env.OPENSEARCH_USER && process.env.OPENSEARCH_PASSWORD) {
        return {
            username: process.env.OPENSEARCH_USER,
            password: process.env.OPENSEARCH_PASSWORD
        };
    }
    return undefined;
}
async function embedWithBedrock(text) {
    try {
        const payload = { inputText: text };
        const command = new client_bedrock_runtime_1.InvokeModelCommand({
            modelId: 'amazon.titan-embed-text-v2:0',
            contentType: 'application/json',
            accept: 'application/json',
            body: JSON.stringify(payload)
        });
        const response = await bedrockClient.send(command);
        const body = JSON.parse(new TextDecoder().decode(response.body));
        return body.embedding;
    }
    catch (error) {
        console.error('Bedrock embedding failed:', error);
        return fakeEmbedding(text);
    }
}
function fakeEmbedding(text) {
    const arr = new Array(1536).fill(0).map((_, i) => ((text.charCodeAt(i % text.length) % 32) / 31));
    return arr;
}
async function getSecretValue(secretName) {
    try {
        const command = new client_secrets_manager_1.GetSecretValueCommand({ SecretId: secretName });
        const response = await secretsClient.send(command);
        return response.SecretString || '';
    }
    catch (error) {
        console.error(`Failed to retrieve secret ${secretName}:`, error);
        throw error;
    }
}
//# sourceMappingURL=svc.js.map