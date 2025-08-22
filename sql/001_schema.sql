-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Tenancy & visibility
CREATE TABLE IF NOT EXISTS tenant (
  tenant_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Canonical entity (person or org)
CREATE TYPE entity_kind AS ENUM ('employee','user','client','organization');

CREATE TABLE IF NOT EXISTS entity (
  entity_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenant(tenant_id),
  kind entity_kind NOT NULL,
  display_name TEXT NOT NULL,
  email TEXT,
  org TEXT,
  attributes JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_entity_tenant_kind ON entity (tenant_id, kind);
CREATE INDEX idx_entity_attributes ON entity USING gin (attributes);
CREATE INDEX idx_entity_email ON entity (email) WHERE email IS NOT NULL;
CREATE INDEX idx_entity_search ON entity (display_name, email, org);

-- Notes (also embedded to vector store)
CREATE TABLE IF NOT EXISTS note (
  note_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id UUID NOT NULL REFERENCES entity(entity_id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  embedding_dim INT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_note_entity_created ON note (entity_id, created_at DESC);

-- Access policies (simplified)
CREATE TABLE IF NOT EXISTS access_policy (
  policy_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenant(tenant_id),
  role TEXT NOT NULL,
  allow_kinds entity_kind[] NOT NULL DEFAULT '{employee,user,client}'::entity_kind[],
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Entity links for merging/relating entities
CREATE TABLE IF NOT EXISTS entity_link (
  link_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_entity_id UUID NOT NULL REFERENCES entity(entity_id) ON DELETE CASCADE,
  target_entity_id UUID NOT NULL REFERENCES entity(entity_id) ON DELETE CASCADE,
  link_type TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(source_entity_id, target_entity_id, link_type)
);

CREATE INDEX idx_entity_link_source ON entity_link (source_entity_id);
CREATE INDEX idx_entity_link_target ON entity_link (target_entity_id);

-- Interactions tracking
CREATE TABLE IF NOT EXISTS interaction (
  interaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id UUID NOT NULL REFERENCES entity(entity_id) ON DELETE CASCADE,
  interaction_type TEXT NOT NULL,
  summary TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_interaction_entity_occurred ON interaction (entity_id, occurred_at DESC);

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_entity_updated_at BEFORE UPDATE ON entity 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();