-- World Research Day. Run this entire script in one dedicated Postbase project.
-- Safe to run again. No posts, votes, passwords or example data are added.
BEGIN;

CREATE TABLE IF NOT EXISTS wrd_posts (
  id uuid PRIMARY KEY,
  created_at timestamptz(3) NOT NULL DEFAULT now(),
  edition integer NOT NULL CHECK (edition >= 2026),
  finding varchar(400) NOT NULL DEFAULT '',
  method varchar(400) NOT NULL DEFAULT '',
  question varchar(400) NOT NULL DEFAULT '',
  first_name varchar(60) NOT NULL DEFAULT '',
  country varchar(2) NOT NULL,
  kind varchar(20) NOT NULL,
  nominated boolean NOT NULL DEFAULT false,
  flags text NOT NULL DEFAULT '',
  approved boolean NOT NULL DEFAULT false,
  hidden boolean NOT NULL DEFAULT false,
  slot smallint CHECK (slot BETWEEN 1 AND 5),
  plain varchar(200) NOT NULL DEFAULT '',
  UNIQUE (edition, slot),
  UNIQUE (edition, id),
  CHECK (btrim(finding) <> '' OR btrim(question) <> ''),
  CHECK (NOT nominated OR btrim(question) <> ''),
  CHECK (slot IS NULL OR (nominated AND approved AND btrim(plain) <> ''))
);

CREATE INDEX IF NOT EXISTS wrd_public_wall ON wrd_posts (created_at DESC, id DESC)
  WHERE approved AND NOT hidden;
CREATE INDEX IF NOT EXISTS wrd_candidates ON wrd_posts (edition, created_at DESC)
  WHERE nominated;

CREATE TABLE IF NOT EXISTS wrd_ballots (
  edition integer PRIMARY KEY CHECK (edition >= 2026),
  state text NOT NULL DEFAULT 'planned' CHECK (state IN ('planned', 'open', 'closed')),
  chosen_id uuid REFERENCES wrd_posts(id) ON DELETE SET NULL,
  step text NOT NULL DEFAULT 'chosen' CHECK (step IN ('chosen', 'ethics', 'running', 'result')),
  news varchar(400) NOT NULL DEFAULT '',
  CHECK (chosen_id IS NULL OR state = 'closed')
);

CREATE UNIQUE INDEX IF NOT EXISTS wrd_one_open_vote ON wrd_ballots (state)
  WHERE state = 'open';

CREATE TABLE IF NOT EXISTS wrd_votes (
  edition integer NOT NULL REFERENCES wrd_ballots(edition),
  voter varchar(64) NOT NULL,
  post_id uuid NOT NULL,
  PRIMARY KEY (edition, voter),
  FOREIGN KEY (edition, post_id) REFERENCES wrd_posts(edition, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS wrd_tally ON wrd_votes (edition, post_id);

CREATE TABLE IF NOT EXISTS wrd_limits (
  token varchar(64) PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS wrd_expiry ON wrd_limits (expires_at);

REVOKE ALL ON wrd_posts, wrd_ballots, wrd_votes, wrd_limits FROM PUBLIC;

COMMIT;
