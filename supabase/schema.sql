-- mi-turno · esquema de base de datos para Supabase
-- Ejecutalo en Supabase → SQL Editor → New query → Run. Se puede correr más de una vez.
--
-- Cada colección es una tabla con (id, data jsonb). El panel guarda cada registro
-- completo y se sincroniza en tiempo real entre todos los dispositivos.
-- Solo los emails cargados en public.admins pueden leer o escribir.
-- La página pública de reservas NO accede directo: pasa por la API del servidor
-- (/api/public/*), que usa la service role key y expone solo lo necesario.

create table if not exists public.admins (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

drop policy if exists "admins se ven" on public.admins;
create policy "admins se ven" on public.admins for select to authenticated using (public.is_admin());

do $$
declare t text;
begin
  foreach t in array array['config','staff','services','clients','appts','novelties','products',
                           'stockmov','coupons','resources','stores','wallets','cashmov','templates','invoices']
  loop
    execute format('create table if not exists public.%I (
      id text primary key,
      data jsonb not null default ''{}''::jsonb,
      updated_at timestamptz not null default now()
    )', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admins total" on public.%I', t);
    execute format('create policy "admins total" on public.%I for all to authenticated
                    using (public.is_admin()) with check (public.is_admin())', t);
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- Búsquedas frecuentes de la API pública
create index if not exists appts_date_idx  on public.appts ((data ->> 'date'));
create index if not exists appts_token_idx on public.appts ((data ->> 'token'));

-- ⚠️ Cambiá este email por el tuyo (y agregá uno por cada persona del equipo):
insert into public.admins (email) values ('tu-email@ejemplo.com') on conflict do nothing;
