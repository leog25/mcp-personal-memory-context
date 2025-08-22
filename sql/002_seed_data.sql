-- Seed data for development/testing

-- Create default tenant
INSERT INTO tenant (tenant_id, name) 
VALUES ('00000000-0000-0000-0000-000000000001', 'Default Tenant')
ON CONFLICT DO NOTHING;

-- Sample employees
INSERT INTO entity (tenant_id, kind, display_name, email, org, attributes) VALUES
  ('00000000-0000-0000-0000-000000000001', 'employee', 'John Smith', 'john.smith@company.com', 'Engineering', '{"department": "Backend", "level": "Senior", "location": "NYC"}'),
  ('00000000-0000-0000-0000-000000000001', 'employee', 'Jane Doe', 'jane.doe@company.com', 'Product', '{"department": "Product Management", "level": "Lead", "location": "SF"}'),
  ('00000000-0000-0000-0000-000000000001', 'employee', 'Bob Johnson', 'bob.johnson@company.com', 'Sales', '{"department": "Enterprise Sales", "level": "Manager", "location": "Chicago"}')
ON CONFLICT DO NOTHING;

-- Sample users/customers
INSERT INTO entity (tenant_id, kind, display_name, email, org, attributes) VALUES
  ('00000000-0000-0000-0000-000000000001', 'user', 'Alice Brown', 'alice@customer1.com', 'Customer Corp', '{"tier": "Enterprise", "industry": "Finance"}'),
  ('00000000-0000-0000-0000-000000000001', 'user', 'Charlie Wilson', 'charlie@customer2.com', 'Tech Startup', '{"tier": "Growth", "industry": "SaaS"}')
ON CONFLICT DO NOTHING;

-- Sample clients
INSERT INTO entity (tenant_id, kind, display_name, email, org, attributes) VALUES
  ('00000000-0000-0000-0000-000000000001', 'client', 'Acme Corporation', 'contact@acme.com', 'Acme Corporation', '{"type": "B2B", "size": "Enterprise", "revenue": "100M+"}'),
  ('00000000-0000-0000-0000-000000000001', 'client', 'Global Industries', 'info@global.com', 'Global Industries', '{"type": "B2B", "size": "Mid-Market", "revenue": "10-50M"}')
ON CONFLICT DO NOTHING;

-- Sample notes
WITH entities AS (
  SELECT entity_id, display_name FROM entity WHERE tenant_id = '00000000-0000-0000-0000-000000000001' LIMIT 3
)
INSERT INTO note (entity_id, text, embedding_dim) 
SELECT 
  entity_id,
  'Initial meeting notes for ' || display_name || '. Discussed project requirements and timeline.',
  1536
FROM entities
ON CONFLICT DO NOTHING;