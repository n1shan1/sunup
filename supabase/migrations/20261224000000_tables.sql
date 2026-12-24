-- The shared tables of a home-services company, who may read them, and what the owner can change.
-- Money is in whole cents of US dollars. Times are in UTC. Days are counted in the business's time zone.

create table business (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users on delete cascade, -- Empty only for the business that catches requests from the public website.
  form_id uuid not null unique default gen_random_uuid(), -- Public. The website sends it with each request.
  name text not null check (length(name) between 1 and 80),
  phone text not null,
  time_zone text not null,
  services text[] not null check (cardinality(services) > 0),
  reply_target_minutes int not null default 15 check (reply_target_minutes between 5 and 240),
  -- A demo's day starts at 7 in the morning, whatever the real time is. Everything that asks "now?" adds this.
  clock_offset interval not null default '0',
  clock_ahead_seconds float8 generated always as (extract(epoch from clock_offset)) stored,
  created_at timestamptz not null default now()
);

create table member (
  user_id uuid primary key references auth.users on delete cascade,
  business_id uuid not null references business on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'staff'))
);
create index on member (business_id);

create table technician (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references business on delete cascade,
  name text not null,
  unique (business_id, id)
);

create table customer (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references business on delete cascade,
  name text not null check (length(name) between 1 and 100),
  phone text not null check (phone ~ '^\+1[2-9]\d{9}$'),
  email text check (length(email) <= 200),
  address text check (length(address) <= 200),
  contact_consent boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id, phone),
  unique (business_id, id)
);

create table lead (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references business on delete cascade,
  customer_id uuid not null,
  source text not null check (source in ('website_form', 'ai_receptionist', 'phone', 'referral')),
  service text not null,
  urgency text not null check (urgency in ('emergency', 'soon', 'flexible')),
  status text not null default 'new' check (status in ('new', 'contacted', 'booked', 'quoted', 'won', 'lost')),
  created_at timestamptz not null default now(),
  foreign key (business_id, customer_id) references customer (business_id, id) on delete cascade,
  unique (business_id, id)
);
create index on lead (business_id, created_at);
create unique index one_open_lead on lead (customer_id) where status not in ('won', 'lost');

create table message (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  lead_id uuid not null,
  direction text not null check (direction in ('inbound', 'outbound')),
  channel text not null check (channel in ('website_form', 'ai_receptionist', 'phone', 'text')),
  body text not null default '' check (length(body) <= 2000),
  details jsonb not null default '{}',
  submission_id uuid,
  sent_at timestamptz not null default now(),
  delivery_status text not null default 'delivered' check (delivery_status in ('delivered', 'failed')),
  foreign key (business_id, lead_id) references lead (business_id, id) on delete cascade,
  unique (business_id, submission_id) -- Sending the same form again changes nothing.
);
create index on message (lead_id, sent_at);

create table appointment (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  lead_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked', 'done', 'cancelled')),
  created_at timestamptz not null default now(), -- When it was booked.
  foreign key (business_id, lead_id) references lead (business_id, id) on delete cascade,
  check (ends_at > starts_at)
);
create index on appointment (lead_id);
create index on appointment (business_id, starts_at);

create table quote (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  lead_id uuid not null,
  status text not null default 'sent' check (status in ('sent', 'won', 'lost')),
  total_cents bigint not null check (total_cents >= 0),
  valid_until date not null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  foreign key (business_id, lead_id) references lead (business_id, id) on delete cascade,
  unique (business_id, id),
  check ((status = 'sent') = (decided_at is null))
);
create index on quote (lead_id);
create index on quote (business_id, decided_at);

create table quote_line (
  id bigint generated always as identity primary key,
  business_id uuid not null,
  quote_id uuid not null,
  description text not null,
  quantity numeric not null check (quantity > 0),
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  foreign key (business_id, quote_id) references quote (business_id, id) on delete cascade
);
create index on quote_line (quote_id);

create table payment (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  quote_id uuid not null,
  kind text not null default 'payment' check (kind in ('payment', 'refund')), -- A refund is its own row, on the day it was paid back.
  amount_cents bigint not null check (amount_cents > 0),
  status text not null default 'succeeded' check (status in ('pending', 'succeeded', 'failed')),
  provider_reference text,
  settled_at timestamptz,
  foreign key (business_id, quote_id) references quote (business_id, id) on delete cascade,
  check (status <> 'succeeded' or settled_at is not null)
);
create index on payment (quote_id);
create index on payment (business_id, settled_at);

create table job (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  quote_id uuid not null,
  technician_id uuid,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'on_the_way', 'in_progress', 'completed', 'cancelled')),
  foreign key (business_id, quote_id) references quote (business_id, id) on delete cascade,
  foreign key (business_id, technician_id) references technician (business_id, id) on delete set null (technician_id)
);
create unique index one_live_job on job (quote_id) where status <> 'cancelled';
create index on job (business_id, scheduled_at);

create table activity (
  id bigint generated always as identity primary key,
  business_id uuid not null references business on delete cascade,
  record_type text not null check (record_type in ('lead', 'quote', 'job', 'business')),
  record_id uuid not null,
  lead_id uuid,
  action text not null,
  actor text not null check (actor in ('owner', 'staff', 'customer')),
  detail jsonb not null default '{}', -- Staff can read this. Never put an amount of money here.
  created_at timestamptz not null default now()
);
create index on activity (lead_id, created_at);
create index on activity (business_id);

create table recent_use (client text not null, created_at timestamptz not null default now());
create index on recent_use (client, created_at);

-- Who is asking. These run with the database's own rights, so that the rules below don't depend on each other.
create function my_business() returns uuid language sql stable security definer set search_path = '' as $$ select business_id from public.member where user_id = auth.uid() $$;
create function my_role() returns text language sql stable security definer set search_path = '' as $$ select role from public.member where user_id = auth.uid() $$;

-- Everything starts closed. Members read their own business. Only an owner reads money, and that is decided here, not in the app.
do $$ declare t text; begin
  foreach t in array array['business', 'member', 'technician', 'customer', 'lead', 'message', 'appointment', 'quote', 'quote_line', 'payment', 'job', 'activity', 'recent_use'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on %I to service_role', t);
  end loop;
  foreach t in array array['technician', 'customer', 'lead', 'message', 'appointment', 'job', 'activity'] loop
    execute format('grant select on %I to authenticated', t);
    execute format('create policy own on %I for select to authenticated using (business_id = (select public.my_business()))', t);
  end loop;
  foreach t in array array['quote_line', 'payment'] loop
    execute format('grant select on %I to authenticated', t);
    execute format('create policy owner_only on %I for select to authenticated using (business_id = (select public.my_business()) and (select public.my_role()) = ''owner'')', t);
  end loop;
end $$;
grant select on business, member to authenticated;
create policy own on business for select to authenticated using (id = (select public.my_business()));
create policy own on member for select to authenticated using (user_id = (select auth.uid()));
-- Staff need to know that a quote exists and when it ends, but not what it says. So the total is a column nobody can ask for directly.
grant select (id, business_id, lead_id, status, valid_until, created_at, decided_at) on quote to authenticated;
create policy own on quote for select to authenticated using (business_id = (select public.my_business()));
create view quote_total as select id, total_cents from quote where business_id = (select my_business()) and (select my_role()) = 'owner';
revoke all on quote_total from anon, authenticated;
grant select on quote_total to authenticated, service_role;

-- New leads and changes reach open screens through this table.
alter publication supabase_realtime add table activity;
