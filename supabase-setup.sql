-- Run this entire file in your Supabase SQL editor

-- 1. Enable pgvector
create extension if not exists vector;

-- 2. Tables
create table if not exists notes (
  id uuid primary key default gen_random_uuid(),
  raw_text text not null,
  created_at timestamp with time zone default now(),
  vc_id uuid
);

create table if not exists startups (
  id uuid primary key default gen_random_uuid(),
  name text,
  summary text,
  business_model text,
  market text,
  strengths text[],
  weaknesses text[],
  source text default 'notes',
  scores jsonb default '{}',
  trust_label text,
  trust_reason text,
  claim_flags jsonb default '[]',
  embedding vector(1536),
  created_at timestamp with time zone default now()
);

create table if not exists market_maps (
  id uuid primary key default gen_random_uuid(),
  searched_startup_id uuid references startups(id),
  related_startup_ids uuid[],
  created_at timestamp with time zone default now()
);

create table if not exists todos (
  id uuid primary key default gen_random_uuid(),
  task text not null,
  company text,
  urgency text default 'later',
  implicit boolean default false,
  source_quote text,
  done boolean default false,
  created_at timestamp with time zone default now()
);

-- 3. pgvector similarity search function
create or replace function match_startups(query_embedding vector(1536), match_count int)
returns table(id uuid, name text, scores jsonb, similarity float)
language sql stable as $$
  select id, name, scores, 1 - (embedding <=> query_embedding) as similarity
  from startups
  where embedding is not null
  order by embedding <=> query_embedding
  limit match_count;
$$;

-- 4. (Optional) Disable RLS for hackathon — re-enable for production
alter table notes disable row level security;
alter table startups disable row level security;
alter table market_maps disable row level security;
alter table todos disable row level security;
