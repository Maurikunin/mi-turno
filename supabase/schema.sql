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
-- Rol del integrante (Socio, Administrativo, Profesional, Cajero) y su ficha en Personal
alter table public.admins add column if not exists role text not null default 'Socio';
alter table public.admins add column if not exists staff_id text;
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

drop policy if exists "admins se ven" on public.admins;
create policy "admins se ven" on public.admins for select to authenticated using (public.is_admin());
-- Solo los Socios dan o quitan acceso al panel
create or replace function public.is_socio() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email') and role = 'Socio');
$$;
drop policy if exists "socios gestionan" on public.admins;
create policy "socios gestionan" on public.admins for all to authenticated using (public.is_socio()) with check (public.is_socio());

do $$
declare t text;
begin
  foreach t in array array['config','staff','services','clients','appts','novelties','products',
                           'stockmov','coupons','resources','stores','wallets','cashmov','templates','invoices',
                           'categories','series']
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

-- Permisos para la API de datos (por si el proyecto se creó sin "Grant API access").
-- Igual nadie lee nada sin pasar por RLS: solo los emails de admins, y el servidor con la service role.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
revoke execute on function public.is_admin(), public.is_socio() from public, anon;
grant execute on function public.is_admin(), public.is_socio() to authenticated;

-- Búsquedas frecuentes de la API pública
create index if not exists appts_date_idx  on public.appts ((data ->> 'date'));
create index if not exists appts_token_idx on public.appts ((data ->> 'token'));
create index if not exists appts_group_idx on public.appts ((data ->> 'group'));
create index if not exists clients_email_idx on public.clients ((lower(data ->> 'email')));

-- Imágenes de servicios y fotos de profesionales (lectura pública, escritura solo admins)
insert into storage.buckets (id, name, public) values ('imagenes', 'imagenes', true) on conflict (id) do nothing;
drop policy if exists "imagenes admins escriben" on storage.objects;
create policy "imagenes admins escriben" on storage.objects for all to authenticated
  using (bucket_id = 'imagenes' and public.is_admin()) with check (bucket_id = 'imagenes' and public.is_admin());

-- ⚠️ Cambiá este email por el tuyo (y agregá uno por cada persona del equipo):
insert into public.admins (email, role) values ('mauri.kunin17@gmail.com', 'Socio') on conflict do nothing;
