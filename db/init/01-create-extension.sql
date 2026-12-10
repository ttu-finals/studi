-- Ensure the pgvector extension exists. EF Core migrations also create it, but enabling it
-- at container init guarantees the extension is present before the app connects.
CREATE EXTENSION IF NOT EXISTS vector;
