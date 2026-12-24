-- What each number on the dashboard means. The app shows these definitions and never calculates them again.
-- Every view uses the reader's own rights, so staff get no rows about money.

/** One row for each lead. "day" is the day it came in, in the business's time zone. */
create view lead_fact with (security_invoker = true) as
select l.id, l.business_id, l.customer_id, c.name, c.phone, l.source, l.service, l.urgency, l.status, l.created_at,
  (l.created_at at time zone b.time_zone)::date as day,
  r.first_reply_at,
  round(extract(epoch from r.first_reply_at - l.created_at) / 60, 2) as reply_minutes,
  exists (select 1 from appointment a where a.lead_id = l.id and a.status <> 'cancelled') as booked,
  exists (select 1 from quote q where q.lead_id = l.id) as quoted,
  exists (select 1 from quote q join job j on j.quote_id = q.id where q.lead_id = l.id and q.status = 'won' and j.status <> 'cancelled') as won_job
from lead l
join customer c on c.id = l.customer_id
join business b on b.id = l.business_id
-- A message that never arrived is not a reply.
left join lateral (select min(m.sent_at) as first_reply_at from message m where m.lead_id = l.id and m.direction = 'outbound' and m.delivery_status = 'delivered') r on true;

/** One row for each visit. "day" is the day it was booked, not the day it takes place. */
create view visit_fact with (security_invoker = true) as
select a.id, a.business_id, a.lead_id, c.name, l.service, l.source, a.starts_at, a.status, a.created_at, (a.created_at at time zone b.time_zone)::date as day, a.status <> 'cancelled' as counts
from appointment a join lead l on l.id = a.lead_id join customer c on c.id = l.customer_id join business b on b.id = a.business_id;

/** One row for each quote with an answer. "day" is the day of the answer. */
create view decision_fact with (security_invoker = true) as
select q.id, q.business_id, q.lead_id, c.name, l.service, l.source, q.status, q.decided_at, (q.decided_at at time zone b.time_zone)::date as day,
  q.status = 'won' as won,
  -- A cancelled job is no longer a won job. The quote was still won, so the win rate doesn't change.
  exists (select 1 from job j where j.quote_id = q.id and j.status <> 'cancelled') as won_job
from quote q join lead l on l.id = q.lead_id join customer c on c.id = l.customer_id join business b on b.id = q.business_id
where q.status <> 'sent';

/** One row for each payment and refund. "day" is the day the money moved. */
create view payment_fact with (security_invoker = true) as
select p.id, p.business_id, p.quote_id, q.lead_id, c.name, l.service, l.source, p.kind, p.status, p.settled_at, (p.settled_at at time zone b.time_zone)::date as day,
  case p.kind when 'refund' then -p.amount_cents else p.amount_cents end as signed_cents, p.status = 'succeeded' as counts
from payment p join quote q on q.id = p.quote_id join lead l on l.id = q.lead_id join customer c on c.id = l.customer_id join business b on b.id = p.business_id;

/** The numbers for a range of days, both ends included. Rates come as their two parts, so the app can say how many records are behind them. */
create function numbers(p_from date, p_to date, p_source text default null)
returns table (leads int, replied int, reply_minutes numeric, booked int, visits int, decided int, won int, won_jobs int, money_cents bigint, first_day date)
language sql stable set search_path = '' as $$
  select l.leads, l.replied, l.reply_minutes, l.booked, v.visits, d.decided, d.won, d.won_jobs,
    case when public.my_role() = 'staff' then null else p.money_cents end,
    (select min(f.day) from public.lead_fact f)
  from
    (select count(*)::int as leads, count(f.first_reply_at)::int as replied, round(percentile_cont(0.5) within group (order by f.reply_minutes)::numeric, 1) as reply_minutes, (count(*) filter (where f.booked))::int as booked
      from public.lead_fact f where f.day between p_from and p_to and (p_source is null or f.source = p_source)) l,
    (select count(*)::int as visits from public.visit_fact f where f.counts and f.day between p_from and p_to and (p_source is null or f.source = p_source)) v,
    (select count(*)::int as decided, (count(*) filter (where f.won))::int as won, (count(*) filter (where f.won_job))::int as won_jobs from public.decision_fact f where f.day between p_from and p_to and (p_source is null or f.source = p_source)) d,
    (select coalesce(sum(f.signed_cents), 0)::bigint as money_cents from public.payment_fact f where f.counts and f.day between p_from and p_to and (p_source is null or f.source = p_source)) p
$$;

/** Leads for each week that starts on a Monday, and each source. Weeks without leads are left out. */
create function leads_by_week(p_from date, p_to date, p_source text default null) returns table (week date, source text, leads int)
language sql stable set search_path = '' as $$
  select date_trunc('week', f.day)::date, f.source, count(*)::int from public.lead_fact f where f.day between p_from and p_to and (p_source is null or f.source = p_source) group by 1, 2 order by 1, 2
$$;

/** How far the leads of a range of days have come so far. A lead that skipped a step still counts for it. */
create function lead_path(p_from date, p_to date, p_source text default null) returns table (leads int, replied int, booked int, quoted int, won int)
language sql stable set search_path = '' as $$
  select count(*)::int,
    (count(*) filter (where f.first_reply_at is not null or f.booked or f.quoted or f.won_job))::int,
    (count(*) filter (where f.booked or f.quoted or f.won_job))::int,
    (count(*) filter (where f.quoted or f.won_job))::int,
    (count(*) filter (where f.won_job))::int
  from public.lead_fact f where f.day between p_from and p_to and (p_source is null or f.source = p_source)
$$;

/** What needs a person today. "overdue" is the only thing the app shows in red. */
create view attention with (security_invoker = true) as
select 'lead' as kind, f.id as record_id, f.id as lead_id, f.name, f.service, f.urgency, f.created_at as at, f.day, true as overdue
from lead_fact f join business b on b.id = f.business_id
where f.status = 'new' and f.first_reply_at is null and now() + b.clock_offset - f.created_at > make_interval(mins => b.reply_target_minutes)
union all
select 'quote', q.id, q.lead_id, c.name, l.service, l.urgency, null, q.valid_until, q.valid_until < ((now() + b.clock_offset) at time zone b.time_zone)::date
from quote q join lead l on l.id = q.lead_id join customer c on c.id = l.customer_id join business b on b.id = q.business_id
where q.status = 'sent' and q.valid_until <= ((now() + b.clock_offset) at time zone b.time_zone)::date + 6
union all
select 'job', j.id, q.lead_id, c.name, l.service, l.urgency, j.scheduled_at, (j.scheduled_at at time zone b.time_zone)::date, (j.scheduled_at at time zone b.time_zone)::date <= ((now() + b.clock_offset) at time zone b.time_zone)::date
from job j join quote q on q.id = j.quote_id join lead l on l.id = q.lead_id join customer c on c.id = l.customer_id join business b on b.id = j.business_id
where j.status = 'scheduled' and j.technician_id is null;

/** Visits and jobs together, by the day they take place. */
create view schedule with (security_invoker = true) as
select 'visit' as kind, a.id, a.business_id, a.lead_id, c.name, c.address, l.service, a.starts_at as at, (a.starts_at at time zone b.time_zone)::date as day, a.status, null as technician
from appointment a join lead l on l.id = a.lead_id join customer c on c.id = l.customer_id join business b on b.id = a.business_id
union all
select 'job', j.id, j.business_id, q.lead_id, c.name, c.address, l.service, j.scheduled_at, (j.scheduled_at at time zone b.time_zone)::date, j.status, t.name
from job j join quote q on q.id = j.quote_id join lead l on l.id = q.lead_id join customer c on c.id = l.customer_id join business b on b.id = j.business_id left join technician t on t.id = j.technician_id;

revoke all on lead_fact, visit_fact, decision_fact, payment_fact, attention, schedule from anon, authenticated;
grant select on lead_fact, visit_fact, decision_fact, payment_fact, attention, schedule to authenticated, service_role;
revoke execute on function numbers(date, date, text), leads_by_week(date, date, text), lead_path(date, date, text) from public, anon;
grant execute on function numbers(date, date, text), leads_by_week(date, date, text), lead_path(date, date, text) to authenticated;
