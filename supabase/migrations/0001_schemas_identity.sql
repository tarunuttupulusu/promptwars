-- 0001_schemas_identity.sql
-- Foundry — Lost & Found Detective
-- Milestone M1: Extensions, private schema, campuses, locations, profiles, and campus memberships.
-- Target: Supabase PostgreSQL (not executed in local SQLite demo mode).

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

-- Non-exposed private schema for secrets, worker state, and internal procedures
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO postgres, service_role;

-- Timestamp maintenance helper (search_path locked down)
CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
END;
$$;

-- Campuses
CREATE TABLE IF NOT EXISTS public.campuses (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    name text NOT NULL UNIQUE,
    timezone text NOT NULL DEFAULT 'Asia/Kolkata',
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TRIGGER trg_campuses_updated_at
    BEFORE UPDATE ON public.campuses
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Campus locations (hierarchical, alias-aware, composite uniqueness for cross-campus FK protection)
CREATE TABLE IF NOT EXISTS public.locations (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    campus_id uuid NOT NULL REFERENCES public.campuses(id),
    name text NOT NULL,
    aliases text[] NOT NULL DEFAULT '{}'::text[],
    parent_id uuid,
    is_collection_point boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    UNIQUE (campus_id, name),
    UNIQUE (id, campus_id),
    FOREIGN KEY (parent_id, campus_id) REFERENCES public.locations(id, campus_id)
);

CREATE TRIGGER trg_locations_updated_at
    BEFORE UPDATE ON public.locations
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Profiles (linked to Supabase auth.users; intentionally contains NO editable role or campus column)
CREATE TABLE IF NOT EXISTS public.profiles (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(display_name)) BETWEEN 1 AND 80),
    avatar_key text,
    department text CHECK (department IS NULL OR pg_catalog.char_length(pg_catalog.btrim(department)) <= 80),
    year text CHECK (year IS NULL OR pg_catalog.char_length(pg_catalog.btrim(year)) <= 40),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Campus memberships (server-controlled roles and state)
CREATE TABLE IF NOT EXISTS public.campus_memberships (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
    campus_id uuid NOT NULL REFERENCES public.campuses(id),
    role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'staff', 'admin')),
    state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'active', 'revoked')),
    approved_by uuid REFERENCES public.profiles(user_id),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    UNIQUE (user_id, campus_id)
);

CREATE TRIGGER trg_campus_memberships_updated_at
    BEFORE UPDATE ON public.campus_memberships
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Append-only audit log of membership privilege/state changes
CREATE TABLE IF NOT EXISTS public.membership_events (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    membership_id uuid NOT NULL REFERENCES public.campus_memberships(id),
    actor_id uuid NOT NULL REFERENCES public.profiles(user_id),
    previous_role text NOT NULL CHECK (previous_role IN ('student', 'staff', 'admin')),
    previous_state text NOT NULL CHECK (previous_state IN ('pending', 'active', 'revoked')),
    next_role text NOT NULL CHECK (next_role IN ('student', 'staff', 'admin')),
    next_state text NOT NULL CHECK (next_state IN ('pending', 'active', 'revoked')),
    reason text,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);
