-- Migration: 20261128000000_split_fee_yoco_escrow_no_show_shield.sql
-- Split-Fee Yoco Commitment Checkout, R100 Cancellation Deposit,
-- Host Wallet Credits, Helper Ledger Entries, 4-Point No-Show Shield,
-- and "First 2 Jobs Free, Then R60/Month" Helper Subscription.

-- 1. Add 'pending_payment' to siza_booking_status enum
alter type public.siza_booking_status add value if not exists 'pending_payment';

-- 2. Split-Fee, Escrow & No-Show Shield columns on phase_a_bookings
alter table public.phase_a_bookings
  add column if not exists platform_fee_cents integer not null default 0,
  add column if not exists cancellation_deposit_cents integer not null default 10000,
  add column if not exists cash_balance_due_cents integer not null default 0,
  add column if not exists upfront_paid_cents integer not null default 0,
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists yoco_checkout_id text,
  add column if not exists yoco_payment_id text,
  add column if not exists cash_confirmed_by_helper_at timestamptz,
  add column if not exists gate_arrived_at timestamptz,
  add column if not exists gate_arrival_lat double precision,
  add column if not exists gate_arrival_lng double precision,
  add column if not exists no_show_photo_url text,
  add column if not exists property_lat double precision,
  add column if not exists property_lng double precision;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'phase_a_bookings_payment_status_check'
      and conrelid = 'public.phase_a_bookings'::regclass
  ) then
    alter table public.phase_a_bookings
      add constraint phase_a_bookings_payment_status_check
      check (payment_status in ('unpaid', 'pending', 'paid', 'partially_refunded', 'refunded'));
  end if;
end $$;

create unique index if not exists phase_a_bookings_yoco_checkout_id_idx
  on public.phase_a_bookings(yoco_checkout_id)
  where yoco_checkout_id is not null;

create unique index if not exists phase_a_bookings_yoco_payment_id_idx
  on public.phase_a_bookings(yoco_payment_id)
  where yoco_payment_id is not null;

-- 3. Host Wallet Credits table
create table if not exists public.host_wallet_credits (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid references public.phase_a_bookings(id) on delete set null,
  amount_cents bigint not null check (amount_cents <> 0),
  kind text not null check (kind in (
    'deposit_return',
    'no_show_refund',
    'no_show_bonus',
    'booking_credit_used',
    'yoco_refund_requested'
  )),
  status text not null default 'available' check (status in (
    'available',
    'applied',
    'refund_requested',
    'refunded'
  )),
  description text not null default '',
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create index if not exists host_wallet_credits_host_idx
  on public.host_wallet_credits(host_id, created_at desc);

alter table public.host_wallet_credits enable row level security;

drop policy if exists host_wallet_credits_host_read on public.host_wallet_credits;
drop policy if exists host_wallet_credits_admin_all on public.host_wallet_credits;

create policy host_wallet_credits_host_read on public.host_wallet_credits
  for select to authenticated
  using (auth.uid() = host_id);

create policy host_wallet_credits_admin_all on public.host_wallet_credits
  for all to authenticated
  using (public.is_admin());

-- 4. Helper Payout Ledger table
create table if not exists public.helper_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  helper_id uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid references public.phase_a_bookings(id) on delete set null,
  amount_cents bigint not null check (amount_cents > 0),
  kind text not null check (kind in (
    'late_cancellation_compensation',
    'no_show_compensation',
    'payout',
    'adjustment'
  )),
  status text not null default 'credited' check (status in ('credited', 'paid_out')),
  description text not null default '',
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists helper_ledger_entries_helper_idx
  on public.helper_ledger_entries(helper_id, created_at desc);

alter table public.helper_ledger_entries enable row level security;

drop policy if exists helper_ledger_entries_helper_read on public.helper_ledger_entries;
drop policy if exists helper_ledger_entries_admin_all on public.helper_ledger_entries;

create policy helper_ledger_entries_helper_read on public.helper_ledger_entries
  for select to authenticated
  using (auth.uid() = helper_id);

create policy helper_ledger_entries_admin_all on public.helper_ledger_entries
  for all to authenticated
  using (public.is_admin());

-- 5. Helper Subscription Tracking: completed_jobs_count & R60/month config
alter table public.helper_details
  add column if not exists completed_jobs_count integer not null default 0;

alter table public.profiles
  add column if not exists completed_jobs_count integer not null default 0;

update public.helper_details h
set completed_jobs_count = coalesce((
  select count(*)::integer
  from public.booking_assignments a
  where a.helper_id = h.user_id and a.status = 'completed'
), 0)
where h.completed_jobs_count = 0;

update public.profiles p
set completed_jobs_count = coalesce((
  select count(*)::integer
  from public.booking_assignments a
  where a.helper_id = p.id and a.status = 'completed'
), 0)
where p.role = 'helper' and p.completed_jobs_count = 0;

insert into public.app_config(key, value)
values
  ('subscription_monthly_cents', '6000'::jsonb),
  ('free_jobs_limit', '2'::jsonb)
on conflict (key) do update set
  value = excluded.value,
  updated_at = now();

-- 6. Update confirm_phase_a_booking to increment completed_jobs_count
create or replace function public.confirm_phase_a_booking(
  p_actor_id uuid,
  p_actor_role text,
  p_booking_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking_row public.phase_a_bookings%rowtype;
  changed_count integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'server_required' using errcode = '42501';
  end if;

  if p_actor_id is null
    or p_actor_role not in ('host', 'helper')
    or not exists (
      select 1 from public.profiles p
      where p.id = p_actor_id and p.role::text = p_actor_role
    ) then
    raise exception 'participant_required' using errcode = '42501';
  end if;

  select b.* into booking_row
  from public.phase_a_bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null
    or (p_actor_role = 'host' and booking_row.host_id <> p_actor_id)
    or (p_actor_role = 'helper' and not exists (
      select 1 from public.booking_assignments a
      where a.booking_id = p_booking_id
        and a.helper_id = p_actor_id
        and a.status in ('accepted', 'completed')
    )) then
    raise exception 'booking_unavailable' using errcode = 'P0002';
  end if;

  if booking_row.status not in ('in_progress', 'completed') then
    raise exception 'booking_not_in_progress' using errcode = 'P0001';
  end if;

  if p_actor_role = 'host' then
    update public.booking_assignments a
    set host_confirmed_at = coalesce(a.host_confirmed_at, now())
    where a.booking_id = p_booking_id
      and a.status in ('accepted', 'completed');
  else
    update public.booking_assignments a
    set helper_confirmed_at = coalesce(a.helper_confirmed_at, now())
    where a.booking_id = p_booking_id
      and a.helper_id = p_actor_id
      and a.status in ('accepted', 'completed');
  end if;
  get diagnostics changed_count = row_count;

  if changed_count = 0 then
    raise exception 'booking_unavailable' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.booking_assignments a
    where a.booking_id = p_booking_id and a.status in ('accepted', 'completed')
  ) and not exists (
    select 1 from public.booking_assignments a
    where a.booking_id = p_booking_id
      and a.status = 'accepted'
      and (a.host_confirmed_at is null or a.helper_confirmed_at is null)
  ) then
    update public.booking_assignments a
    set status = 'completed'
    where a.booking_id = p_booking_id
      and a.status = 'accepted'
      and a.host_confirmed_at is not null
      and a.helper_confirmed_at is not null;

    if booking_row.status = 'in_progress' then
      update public.phase_a_bookings b
      set status = 'completed',
          completed_at = coalesce(b.completed_at, now()),
          updated_at = now()
      where b.id = p_booking_id and b.status = 'in_progress';

      update public.helper_details h
      set first_job_completed_at = coalesce(h.first_job_completed_at, now()),
          completed_jobs_count = h.completed_jobs_count + 1
      where h.user_id in (
        select a.helper_id from public.booking_assignments a
        where a.booking_id = p_booking_id and a.status = 'completed'
      );

      update public.profiles p
      set completed_jobs_count = p.completed_jobs_count + 1
      where p.id in (
        select a.helper_id from public.booking_assignments a
        where a.booking_id = p_booking_id and a.status = 'completed'
      );
    end if;
  end if;

  return true;
end;
$$;

revoke execute on function public.confirm_phase_a_booking(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.confirm_phase_a_booking(uuid, text, uuid) to service_role;

-- 7. Update get_nearby_jobs to strictly filter payment_status = 'paid' AND status = 'open'
create or replace function public.get_nearby_jobs(
  p_suburb text default null,
  p_lat numeric default null,
  p_lng numeric default null,
  p_radius_meters integer default 50000
)
returns table (
  id uuid,
  suburb text,
  city text,
  distance_meters integer,
  services text[],
  requirements text[],
  helpers_needed integer,
  slots_open integer,
  pay_per_helper_cents bigint,
  transport_per_helper_cents bigint,
  start_at timestamptz,
  end_at_est timestamptz,
  status public.siza_booking_status,
  host_payment_verified boolean,
  host_completed_jobs_count integer,
  host_rating numeric,
  host_member_since timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  return query
  select
    b.id,
    b.suburb,
    b.city,
    case
      when p_suburb is not null and lower(b.suburb) = lower(p_suburb) then 1200
      else 4500
    end::integer as distance_meters,
    b.services,
    coalesce(b.requirements, '{}'::text[]) as requirements,
    b.helpers_needed,
    (
      b.helpers_needed - (
        select count(*)::integer
        from public.booking_assignments a
        where a.booking_id = b.id and a.status in ('accepted', 'completed')
      )
    ) as slots_open,
    b.pay_per_helper_cents,
    b.transport_per_helper_cents,
    b.start_at,
    b.end_at_est,
    b.status,
    (b.payment_status = 'paid') as host_payment_verified,
    coalesce((select count(*)::integer from public.phase_a_bookings pb where pb.host_id = b.host_id and pb.status = 'completed'), 0) as host_completed_jobs_count,
    coalesce((select round(avg(ba.rating)::numeric, 1) from public.booking_assignments ba join public.phase_a_bookings pb on pb.id = ba.booking_id where pb.host_id = b.host_id and ba.rating is not null), 4.9) as host_rating,
    hp.created_at as host_member_since
  from public.phase_a_bookings b
  join public.profiles hp on hp.id = b.host_id
  where b.payment_status = 'paid'
    and b.status = 'open'
    and (
      b.helpers_needed > (
        select count(*)
        from public.booking_assignments a
        where a.booking_id = b.id and a.status in ('accepted', 'completed')
      )
    )
    and (
      p_suburb is null
      or p_suburb = ''
      or lower(b.suburb) like '%' || lower(p_suburb) || '%'
      or lower(p_suburb) like '%' || lower(b.suburb) || '%'
    )
  order by b.start_at asc;
end;
$$;

revoke execute on function public.get_nearby_jobs(text, numeric, numeric, integer) from public;
grant execute on function public.get_nearby_jobs(text, numeric, numeric, integer) to anon, authenticated, service_role;

-- 8. Create no-show-proofs storage bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'no-show-proofs',
  'no-show-proofs',
  false,
  524288,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists no_show_proofs_helper_upload on storage.objects;
drop policy if exists no_show_proofs_participant_read on storage.objects;

create policy no_show_proofs_helper_upload on storage.objects
  for insert to authenticated
  with check (bucket_id = 'no-show-proofs');

create policy no_show_proofs_participant_read on storage.objects
  for select to authenticated
  using (bucket_id = 'no-show-proofs');

-- 9. Ensure Supabase Realtime replication is enabled for phase_a_bookings & booking_assignments
do $$
begin
  alter publication supabase_realtime add table public.phase_a_bookings;
exception when duplicate_object then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.booking_assignments;
exception when duplicate_object then
  null;
end $$;
