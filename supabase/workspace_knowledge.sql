-- Private personal learning library for the Prisma owner.
create table public.workspace_knowledge (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  source_type text not null check (source_type in ('book','podcast','video','article','course','conversation','other')),
  source_title text not null check (char_length(btrim(source_title)) between 1 and 300),
  source_author text check (char_length(source_author) <= 300),
  source_reference text check (char_length(source_reference) <= 300),
  source_url text check (source_url is null or (char_length(source_url) <= 2000 and source_url ~* '^https?://')),
  learned_on date not null default current_date,
  topic text not null check (topic in ('Vendas','Marketing','Finanças','Operações','Gestão e liderança','Estratégia','Produção criativa','Tecnologia','Outro')),
  business_line text check (business_line is null or business_line in ('futebol','conteudo','redes-sociais','eventos')),
  insight text not null check (char_length(btrim(insight)) between 1 and 20000),
  application text check (char_length(application) <= 20000),
  action_due date,
  result text check (char_length(result) <= 20000),
  tags text[] not null default '{}',
  status text not null default 'saved' check (status in ('saved','to_apply','testing','applied')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workspace_knowledge_action_required check (status = 'saved' or coalesce(char_length(btrim(application)), 0) > 0),
  constraint workspace_knowledge_tags_limit check (cardinality(tags) <= 20)
);
create index workspace_knowledge_owner_date_idx on public.workspace_knowledge (created_by, learned_on desc, created_at desc);
alter table public.workspace_knowledge enable row level security;
revoke all on table public.workspace_knowledge from public, anon, authenticated;
grant select, insert, update on table public.workspace_knowledge to authenticated;
create policy workspace_knowledge_read on public.workspace_knowledge
  for select to authenticated using ((select auth.uid()) = created_by and (select public.is_workspace_owner()));
create policy workspace_knowledge_create on public.workspace_knowledge
  for insert to authenticated with check ((select auth.uid()) = created_by and (select public.is_workspace_owner()));
create policy workspace_knowledge_update on public.workspace_knowledge
  for update to authenticated using ((select auth.uid()) = created_by and (select public.is_workspace_owner()))
  with check ((select auth.uid()) = created_by and (select public.is_workspace_owner()));
