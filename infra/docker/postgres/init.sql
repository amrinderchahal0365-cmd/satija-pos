-- Postgres init script: enables required extensions for the platform.
-- Runs once on first container start.

-- pgcrypto: gen_random_uuid(), digest()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- citext: case-insensitive email/sku columns
CREATE EXTENSION IF NOT EXISTS "citext";

-- pg_trgm: trigram fuzzy search (menu, customer name, etc.)
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- unaccent: diacritic-insensitive search (latin menu items, customer names)
CREATE EXTENSION IF NOT EXISTS "unaccent";

-- pgvector: customer segmentation embeddings (Phase 11)
CREATE EXTENSION IF NOT EXISTS "vector";
