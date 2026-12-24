-- Everything that changes a record. Each function checks who is asking, and writes down what happened.

create function log_it(b uuid, p_type text, p_record uuid, p_lead uuid, p_action text, p_detail jsonb default '{}', p_actor text default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.activity (business_id, record_type, record_id, lead_id, action, actor, detail, created_at)
  select b, p_type, p_record, p_lead, p_action, coalesce(p_actor, public.my_role(), 'customer'), p_detail, now() + clock_offset from public.business where id = b
$$;

/** Turns one request into one clear lead. The server has already checked every value. Outcomes: created, joined, already_received, unknown_form, day_limit. */
create function receive_enquiry(p_form uuid, p_submission uuid, p_source text, p_name text, p_phone text, p_service text, p_urgency text,
  p_email text default null, p_address text default null, p_note text default '', p_consent boolean default false, p_day_limit int default 200
) returns table (outcome text, lead_id uuid) language plpgsql security definer set search_path = '' as $$
declare b public.business; c public.customer; l public.lead; v_lead uuid; at timestamptz;
  rank constant jsonb := '{"flexible": 0, "soon": 1, "emergency": 2}';
begin
  select * into b from public.business where form_id = p_form;
  if b.id is null then return query select 'unknown_form', null::uuid; return; end if;
  at := now() + b.clock_offset;
  -- One request at a time for each business. Two that arrive together can't both see "no open lead yet".
  perform pg_advisory_xact_lock(hashtext('enquiry ' || b.id));
  select m.lead_id into v_lead from public.message m where m.business_id = b.id and m.submission_id = p_submission;
  if found then return query select 'already_received', v_lead; return; end if;
  if (select count(*) from public.message m where m.business_id = b.id and m.submission_id is not null and m.sent_at > at - interval '24 hours') >= p_day_limit then
    return query select 'day_limit', null::uuid; return;
  end if;
  -- Only blanks are filled. Anyone can type a stranger's phone number into a public form.
  insert into public.customer as known (business_id, name, phone, email, address, contact_consent, created_at)
  values (b.id, p_name, p_phone, p_email, p_address, p_consent, at)
  on conflict (business_id, phone) do update set email = coalesce(known.email, excluded.email), address = coalesce(known.address, excluded.address), contact_consent = known.contact_consent or excluded.contact_consent
  returning * into c;
  select * into l from public.lead where customer_id = c.id and status not in ('won', 'lost') for update;
  if l.id is null then
    insert into public.lead (business_id, customer_id, source, service, urgency, created_at) values (b.id, c.id, p_source, p_service, p_urgency, at) returning * into l;
    outcome := 'created';
  else
    update public.lead set urgency = case when (rank->>p_urgency)::int > (rank->>urgency)::int then p_urgency else urgency end where id = l.id;
    outcome := 'joined';
  end if;
  insert into public.message (business_id, lead_id, direction, channel, body, submission_id, sent_at, details)
  values (b.id, l.id, 'inbound', case when p_source in ('website_form', 'ai_receptionist') then p_source else 'phone' end, coalesce(p_note, ''), p_submission, at, jsonb_strip_nulls(jsonb_build_object(
    'name', p_name, 'phone', p_phone, 'email', p_email, 'address', p_address, 'service', p_service, 'urgency', p_urgency, 'consent', p_consent)));
  perform public.log_it(b.id, 'lead', l.id, l.id, case outcome when 'created' then 'created' else 'enquired_again' end, jsonb_build_object('name', c.name, 'service', p_service), 'customer');
  lead_id := l.id;
  return next;
end $$;

/** Moves a request from the public website into the visitor's own demo. Only the person who sent it knows its number. */
create function claim_request(p_submission uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.message; mine public.business; v_lead uuid; d jsonb;
begin
  select b.* into mine from public.business b where b.id = public.my_business() and b.owner_id = auth.uid();
  if mine.id is null then return null; end if;
  select msg.* into m from public.message msg join public.business b on b.id = msg.business_id where b.owner_id is null and msg.submission_id = p_submission for update of msg;
  if m.id is null then return (select msg.lead_id from public.message msg where msg.business_id = mine.id and msg.submission_id = p_submission); end if;
  d := m.details;
  select r.lead_id into v_lead from public.receive_enquiry(mine.form_id, p_submission, 'website_form', d->>'name', d->>'phone', d->>'service', d->>'urgency', d->>'email', d->>'address', m.body, coalesce((d->>'consent')::boolean, false)) r;
  delete from public.message where id = m.id;
  delete from public.customer c using public.lead l where l.id = m.lead_id and c.id = l.customer_id and not exists (select 1 from public.message x where x.lead_id = l.id);
  return v_lead;
end $$;

/** Finds a lead of the person who asks, or stops. */
create function own_lead(p_lead uuid) returns public.lead language plpgsql stable security definer set search_path = '' as $$
declare l public.lead;
begin
  select * into l from public.lead where id = p_lead and business_id = public.my_business();
  if l.id is null then raise exception 'not_found'; end if;
  return l;
end $$;

create function reply_to_lead(p_lead uuid, p_body text) returns void language plpgsql security definer set search_path = '' as $$
declare l public.lead := public.own_lead(p_lead);
begin
  if length(trim(p_body)) not between 1 and 1000 then raise exception 'bad_text'; end if;
  insert into public.message (business_id, lead_id, direction, channel, body, sent_at) select l.business_id, l.id, 'outbound', 'text', trim(p_body), now() + clock_offset from public.business where id = l.business_id;
  update public.lead set status = 'contacted' where id = l.id and status = 'new';
  perform public.log_it(l.business_id, 'lead', l.id, l.id, 'replied');
end $$;

/** A phone call is a reply too. */
create function log_call(p_lead uuid, p_note text default '') returns void language plpgsql security definer set search_path = '' as $$
declare l public.lead := public.own_lead(p_lead);
begin
  if length(p_note) > 1000 then raise exception 'bad_text'; end if;
  insert into public.message (business_id, lead_id, direction, channel, body, sent_at) select l.business_id, l.id, 'outbound', 'phone', trim(p_note), now() + clock_offset from public.business where id = l.business_id;
  update public.lead set status = 'contacted' where id = l.id and status = 'new';
  perform public.log_it(l.business_id, 'lead', l.id, l.id, 'called');
end $$;

/** "p_local" is a time on the business's own clock, such as 2026-12-29 09:00. */
create function book_visit(p_lead uuid, p_local timestamp) returns void language plpgsql security definer set search_path = '' as $$
declare l public.lead := public.own_lead(p_lead); b public.business; v_start timestamptz;
begin
  select * into b from public.business where id = l.business_id;
  v_start := p_local at time zone b.time_zone;
  if v_start <= now() + b.clock_offset then raise exception 'in_the_past'; end if;
  if l.status in ('won', 'lost') then raise exception 'closed'; end if;
  if exists (select 1 from public.appointment where lead_id = l.id and status = 'booked') then raise exception 'already_booked'; end if;
  insert into public.appointment (business_id, lead_id, starts_at, ends_at, created_at) values (b.id, l.id, v_start, v_start + interval '1 hour', now() + b.clock_offset);
  update public.lead set status = 'booked' where id = l.id and status in ('new', 'contacted');
  perform public.log_it(b.id, 'lead', l.id, l.id, 'visit_booked');
end $$;

create function close_lead(p_lead uuid) returns void language plpgsql security definer set search_path = '' as $$
declare l public.lead := public.own_lead(p_lead);
begin
  if exists (select 1 from public.quote where lead_id = l.id and status = 'sent') then raise exception 'open_quote'; end if;
  update public.appointment set status = 'cancelled' where lead_id = l.id and status = 'booked';
  update public.lead set status = 'lost' where id = l.id and status not in ('won', 'lost');
  if found then perform public.log_it(l.business_id, 'lead', l.id, l.id, 'closed'); end if;
end $$;

/** Locks the quote, so that two clicks can't decide it twice. */
create function own_open_quote(p_quote uuid) returns public.quote language plpgsql security definer set search_path = '' as $$
declare q public.quote;
begin
  if public.my_role() is distinct from 'owner' then raise exception 'owner_only'; end if;
  select * into q from public.quote where id = p_quote and business_id = public.my_business() for update;
  if q.id is null then raise exception 'not_found'; end if;
  if q.status <> 'sent' then raise exception 'decided'; end if;
  return q;
end $$;

/** Won: the job is planned for the given day at 8 in the morning, without a technician. Lost: the lead is closed. */
create function decide_quote(p_quote uuid, p_won boolean, p_job_day date default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare q public.quote := public.own_open_quote(p_quote); b public.business; v_job uuid;
begin
  select * into b from public.business where id = q.business_id;
  if p_won and (p_job_day is null or p_job_day < ((now() + b.clock_offset) at time zone b.time_zone)::date) then raise exception 'in_the_past'; end if;
  update public.quote set status = case when p_won then 'won' else 'lost' end, decided_at = now() + b.clock_offset where id = q.id;
  update public.lead set status = case when p_won then 'won' else 'lost' end where id = q.lead_id;
  if p_won then insert into public.job (business_id, quote_id, scheduled_at) values (b.id, q.id, (p_job_day + time '08:00') at time zone b.time_zone) returning id into v_job; end if;
  perform public.log_it(b.id, 'quote', q.id, q.lead_id, case when p_won then 'quote_won' else 'quote_lost' end);
  return v_job;
end $$;

create function extend_quote(p_quote uuid, p_days int) returns void language plpgsql security definer set search_path = '' as $$
declare q public.quote := public.own_open_quote(p_quote);
begin
  if p_days not between 1 and 60 then raise exception 'bad_days'; end if;
  update public.quote set valid_until = greatest(valid_until, (select ((now() + b.clock_offset) at time zone b.time_zone)::date from public.business b where b.id = q.business_id)) + p_days where id = q.id;
  perform public.log_it(q.business_id, 'quote', q.id, q.lead_id, 'quote_extended', jsonb_build_object('days', p_days));
end $$;

create function own_job(p_job uuid) returns public.job language plpgsql security definer set search_path = '' as $$
declare j public.job;
begin
  select * into j from public.job where id = p_job and business_id = public.my_business() for update;
  if j.id is null then raise exception 'not_found'; end if;
  return j;
end $$;

create function assign_job(p_job uuid, p_technician uuid) returns void language plpgsql security definer set search_path = '' as $$
declare j public.job := public.own_job(p_job); v_name text;
begin
  if j.status in ('completed', 'cancelled') then raise exception 'closed'; end if;
  if p_technician is not null then
    select name into v_name from public.technician where id = p_technician and business_id = j.business_id;
    if v_name is null then raise exception 'not_found'; end if;
  end if;
  if j.technician_id is not distinct from p_technician then return; end if;
  update public.job set technician_id = p_technician where id = j.id;
  perform public.log_it(j.business_id, 'job', j.id, (select lead_id from public.quote where id = j.quote_id), case when v_name is null then 'unassigned' else 'assigned' end, jsonb_strip_nulls(jsonb_build_object('to', v_name)));
end $$;

create function move_job(p_job uuid, p_status text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.job := public.own_job(p_job);
begin
  if j.status in ('completed', 'cancelled') then raise exception 'closed'; end if;
  if p_status = 'cancelled' then null;
  elsif j.technician_id is null then raise exception 'nobody_assigned';
  elsif array_position(array['scheduled', 'on_the_way', 'in_progress', 'completed'], p_status) is distinct from array_position(array['scheduled', 'on_the_way', 'in_progress', 'completed'], j.status) + 1 then raise exception 'wrong_step';
  end if;
  update public.job set status = p_status where id = j.id;
  perform public.log_it(j.business_id, 'job', j.id, (select lead_id from public.quote where id = j.quote_id), 'job_moved', jsonb_build_object('to', p_status));
end $$;

create function save_settings(p_name text, p_reply_target int, p_time_zone text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'owner' then raise exception 'owner_only'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then raise exception 'bad_zone'; end if;
  update public.business set name = trim(p_name), reply_target_minutes = p_reply_target, time_zone = p_time_zone where id = public.my_business();
  perform public.log_it(public.my_business(), 'business', public.my_business(), null, 'settings_changed');
end $$;

/** Demo only. The visitor owns the business and may look at it as staff would. The database then hides money from them as well. */
create function switch_role(p_role text) returns void language sql security definer set search_path = '' as $$
  update public.member m set role = p_role from public.business b where m.user_id = auth.uid() and b.id = m.business_id and b.owner_id = auth.uid()
$$;

create function allow_use(p_client text, p_limit int) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_client));
  delete from public.recent_use where created_at < now() - interval '1 hour';
  if (select count(*) from public.recent_use where client = p_client) >= p_limit then return false; end if;
  insert into public.recent_use (client) values (p_client);
  return true;
end $$;

-- Catches requests from the public website until their sender opens a demo, or until they are deleted.
insert into business (form_id, name, phone, time_zone, services) values
  ('00000000-0000-4000-8000-000000000008', 'Harrow & Pike Roofing', '+16145550142', 'America/New_York', array['Leak repair', 'Storm damage repair', 'Roof inspection', 'Roof replacement', 'Gutter repair']);

/** Runs every hour. Nothing that a visitor typed is older than 24 hours. */
create function clear_old_demos() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where is_anonymous and created_at < now() - interval '22 hours';
  delete from public.customer c using public.business b where b.id = c.business_id and b.owner_id is null and c.created_at < now() - interval '22 hours';
  delete from public.recent_use where created_at < now() - interval '1 hour';
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function my_business(), my_role(), numbers(date, date, text), leads_by_week(date, date, text), lead_path(date, date, text),
  claim_request(uuid), reply_to_lead(uuid, text), log_call(uuid, text), book_visit(uuid, timestamp), close_lead(uuid), decide_quote(uuid, boolean, date), extend_quote(uuid, int),
  assign_job(uuid, uuid), move_job(uuid, text), save_settings(text, int, text), switch_role(text) to authenticated;
grant execute on function my_role(), my_business(), receive_enquiry(uuid, uuid, text, text, text, text, text, text, text, text, boolean, int), allow_use(text, int), clear_old_demos(), numbers(date, date, text), leads_by_week(date, date, text), lead_path(date, date, text) to service_role;

create extension if not exists pg_cron;
select cron.schedule('clear-old-demos', '23 * * * *', 'select public.clear_old_demos()');
