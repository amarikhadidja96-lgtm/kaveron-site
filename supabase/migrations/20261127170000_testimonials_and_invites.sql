-- ==============================================================================
-- Kaveron Agency - Review Invites & Testimonials System
-- Supabase Migration: 20261127170000_testimonials_and_invites.sql
-- ==============================================================================

-- 1. REVIEW INVITES TABLE
-- Stores private client review invitation tokens (hashed with SHA-256)
create table if not exists public.review_invites (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days'),
  used_at timestamptz,
  client_label text, -- Private admin label, never exposed publicly
  token_hash text not null unique
);

-- Enable RLS on review_invites
alter table public.review_invites enable row level security;

-- Indexes for fast lookup
create index if not exists idx_review_invites_token_hash on public.review_invites (token_hash);
create index if not exists idx_review_invites_created_at on public.review_invites (created_at desc);

-- review_invites RLS Policies:
-- Only authenticated admins can view and manage invites.
-- Public/anon has NO access. The Edge Function validates tokens using service_role.
drop policy if exists "Admins have full access to review_invites" on public.review_invites;
create policy "Admins have full access to review_invites"
  on public.review_invites
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());


-- 2. TESTIMONIALS TABLE
-- Client testimonials submitted via invite link or added manually by admin
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(trim(name)) >= 1 and char_length(name) <= 120),
  role_company text check (role_company is null or char_length(role_company) <= 120),
  quote text not null check (char_length(trim(quote)) >= 20 and char_length(trim(quote)) <= 600),
  rating int not null check (rating >= 1 and rating <= 5),
  language text not null default 'en' check (language in ('en', 'ar', 'fr')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  consent_publish boolean not null default true check (consent_publish = true),
  invite_id uuid unique references public.review_invites(id) on delete set null,
  sort_order int not null default 0,
  ip_hash text
);

-- Enable RLS on testimonials
alter table public.testimonials enable row level security;

-- Indexes for performance
create index if not exists idx_testimonials_status_sort on public.testimonials (status, sort_order asc, created_at desc);
create index if not exists idx_testimonials_ip_hash_created on public.testimonials (ip_hash, created_at desc);

-- Testimonials RLS Policies:
-- 1. Admins have full access to view, update, delete, and insert testimonials
drop policy if exists "Admins have full access to testimonials" on public.testimonials;
create policy "Admins have full access to testimonials"
  on public.testimonials
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Public (anon and authenticated) can SELECT approved testimonials only
drop policy if exists "Public can view approved testimonials" on public.testimonials;
create policy "Public can view approved testimonials"
  on public.testimonials
  for select
  to anon, authenticated
  using (status = 'approved' and consent_publish = true);

-- Grant permissions:
-- Revoke all direct modification permissions from anon
revoke insert, update, delete on public.testimonials from anon;
revoke all on public.review_invites from anon;

-- Grant selective column select on testimonials to anon
grant select (name, role_company, quote, rating, language) on public.testimonials to anon;
grant all on public.testimonials to authenticated;
grant all on public.review_invites to authenticated;


-- 3. APPROVED TESTIMONIALS PUBLIC VIEW
-- Exposes only approved testimonials with the designated public columns
create or replace view public.approved_testimonials as
  select
    name,
    role_company,
    quote,
    rating,
    language
  from public.testimonials
  where status = 'approved' and consent_publish = true;

grant select on public.approved_testimonials to anon, authenticated;
