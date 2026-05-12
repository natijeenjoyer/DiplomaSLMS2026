-- Add full-text search to books via trigger pattern.
-- array_to_string is STABLE (not IMMUTABLE), so a GENERATED column is not possible.
-- The trigger approach is the standard PostgreSQL pattern for tsvector maintenance.
-- Uses 'simple' config to handle KK/RU/EN uniformly — no stemming, no stop words.
-- Prisma is unaware of this column and trigger; this is expected schema drift.

ALTER TABLE books
  ADD COLUMN IF NOT EXISTS search_vector tsvector;

CREATE OR REPLACE FUNCTION books_search_vector_update()
  RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  NEW.search_vector := to_tsvector(
    'simple'::regconfig,
    coalesce(NEW.title, '')       || ' ' ||
    coalesce(array_to_string(NEW.authors, ' '), '') || ' ' ||
    coalesce(NEW.isbn, '')        || ' ' ||
    coalesce(NEW.description, '') || ' ' ||
    coalesce(NEW.publisher, '')
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS books_search_vector_trigger ON books;
CREATE TRIGGER books_search_vector_trigger
  BEFORE INSERT OR UPDATE ON books
  FOR EACH ROW EXECUTE FUNCTION books_search_vector_update();

-- Backfill any rows already in the table (seed data etc.)
UPDATE books
SET search_vector = to_tsvector(
  'simple'::regconfig,
  coalesce(title, '')       || ' ' ||
  coalesce(array_to_string(authors, ' '), '') || ' ' ||
  coalesce(isbn, '')        || ' ' ||
  coalesce(description, '') || ' ' ||
  coalesce(publisher, '')
);

CREATE INDEX IF NOT EXISTS books_search_vector_gin
  ON books USING GIN (search_vector);
