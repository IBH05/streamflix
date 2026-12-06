CREATE TABLE IF NOT EXISTS catalog_sections (
  id text PRIMARY KEY,
  name text NOT NULL,
  sort_order integer NOT NULL
);

CREATE TABLE IF NOT EXISTS titles (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('movie', 'series')),
  rating text NOT NULL,
  section_id text REFERENCES catalog_sections (id),
  sort_order integer NOT NULL,
  featured_position integer CHECK (featured_position > 0),
  rank integer CHECK (rank BETWEEN 1 AND 10),
  backdrop_url text NOT NULL,
  thumbnail_url text NOT NULL,
  trailer_url text,
  trailer_start_seconds integer CHECK (trailer_start_seconds >= 0),
  metadata jsonb NOT NULL CHECK (jsonb_typeof(metadata) = 'object')
);

CREATE TABLE IF NOT EXISTS genres (
  name text PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS title_genres (
  title_id text NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
  genre_name text NOT NULL REFERENCES genres (name),
  sort_order integer NOT NULL,
  PRIMARY KEY (title_id, genre_name)
);

CREATE TABLE IF NOT EXISTS seasons (
  title_id text NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
  number integer NOT NULL CHECK (number > 0),
  episode_count integer NOT NULL CHECK (episode_count > 0),
  PRIMARY KEY (title_id, number)
);

CREATE TABLE IF NOT EXISTS accounts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  pin_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_sessions (
  token_hash text PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  profile text NOT NULL DEFAULT 'adult' CHECK (profile IN ('adult', 'kids')),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS app_sessions_expires_at ON app_sessions (expires_at);

CREATE TABLE IF NOT EXISTS favorites (
  account_id bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  profile text NOT NULL CHECK (profile IN ('adult', 'kids')),
  title_id text NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, profile, title_id)
);

CREATE TABLE IF NOT EXISTS purchases (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title_id text NOT NULL REFERENCES titles(id),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, title_id)
);

ALTER TABLE purchases ADD COLUMN IF NOT EXISTS payment_method text CHECK (payment_method IN ('credit', 'debit'));

CREATE TABLE IF NOT EXISTS memberships (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  plan text NOT NULL CHECK (plan IN ('monthly', 'annual')),
  payment_method text NOT NULL CHECK (payment_method IN ('credit', 'debit')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  UNIQUE (account_id, request_id)
);

CREATE TABLE IF NOT EXISTS external_favorites (
  account_id bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title_id text NOT NULL,
  movie jsonb NOT NULL CHECK (jsonb_typeof(movie) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, title_id)
);
