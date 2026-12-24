-- Demo data: 90 days of an invented roofing company. The same for every visitor, with days counted back from today.

/** Looks random, but always gives the same number from 0 to 1 for the same question. */
create function dice(n int, salt text) returns float8 language sql immutable set search_path = '' as $$ select ('x' || substr(md5(salt || ':' || n), 1, 8))::bit(32)::bigint / 4294967296.0 $$;

create function start_demo() returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid(); b uuid; team uuid[]; c uuid; l uuid; q uuid; j jsonb; n int := 0; d int; i int; k int; per_day int;
  zone constant text := 'America/New_York';
  today date := (now() at time zone zone)::date;
  seven timestamptz := (today + time '07:00') at time zone zone;
  made timestamptz; replied timestamptz; visit timestamptz; asked timestamptz; quoted timestamptz; decided timestamptz; job_at timestamptz; settled timestamptz;
  v_day date; hr int; p float8; svc text; src text; urg text; who text; note text; stage text; v_total bigint; deposit bigint; cancelled boolean; paid boolean;
  services constant text[] := array['Leak repair', 'Storm damage repair', 'Roof inspection', 'Roof replacement', 'Gutter repair'];
  low constant int[] := array[380, 900, 450, 9800, 260]; high constant int[] := array[1450, 6400, 2700, 23500, 1900]; -- Whole dollars.
  -- Not 614. The website suggests such a number to its visitors, and theirs must not belong to somebody here.
  areas constant text[] := array['220','740','937','513','330','419','216','440','567','234'];
  firsts constant text[] := array['Alma','Bram','Celia','Desmond','Edie','Farah','Gil','Hana','Ivo','Joan','Kofi','Lena','Milo','Noor','Otis','Petra','Quinn','Rosa','Silas','Tess','Umar','Vera','Wes','Amara','Boris','Cora','Dario','Elsie','Felix','Greta','Hugo','Imani','Jonas','Keiko','Lionel','Mabel','Nico','Opal','Pavel','Ramona','Simone'];
  lasts constant text[] := array['Abbott','Barlow','Chau','Delgado','Eastman','Fisk','Grady','Haddad','Ingram','Jansen','Kessler','Lowry','Mbeki','Novak','Osborne','Pruitt','Reyes','Sandhu','Tolbert','Underhill','Vasquez','Whitaker','Yates','Zeller','Arden','Bexley','Castillo','Doyle','Eriksen','Farrow','Gupta','Holt','Iqbal','Joyner','Kaminski','Lund','Moreau','Nakamura','Okafor','Petrov','Quigley','Rowan','Stroud'];
  streets constant text[] := array['Larkhill Dr','Quarry Bend','Fennel Ct','Old Mill Rd','Alder Pl','Tanager Way','Brindle Ln','Hollis Ave','Copperfield St','Wren Hollow','Sorrel Rd'];
  towns constant text[] := array['Columbus','Dublin','Westerville','Worthington','Upper Arlington','Grove City','Hilliard'];
  notes constant jsonb := '{
    "Leak repair": ["Water stain on the bedroom ceiling. It grows when it rains.", "Drip in the attic near the vent pipe.", "Leak around the skylight."],
    "Storm damage repair": ["Shingles in the yard after the wind last night.", "A branch came down on the back of the roof.", "Hail dents on the vents. I need someone to look."],
    "Roof inspection": ["We are selling in spring and want a report.", "The roof is about 18 years old. Is it still OK?", "Just bought the house and want it checked."],
    "Roof replacement": ["Two layers of old shingles. I want a price for a full replacement.", "The roof is near the end of its life. What would a new one cost?", "Garage and house together, please."],
    "Gutter repair": ["The front gutter overflows in heavy rain.", "A downspout came off the wall.", "Gutters are pulling away at the back."]
  }';
  -- What waits this morning. "at" is minutes before 7 o'clock.
  waiting constant jsonb := '[
    {"name":"Dorothy Vance","at":41,"service":"Leak repair","urgency":"emergency","source":"website_form","address":"84 Alder Pl, Westerville, OH","note":"Water is coming through the kitchen ceiling right now. I put a bucket under it."},
    {"name":"Hector Ruiz","at":498,"service":"Storm damage repair","urgency":"soon","source":"ai_receptionist","address":"1210 Hollis Ave, Columbus, OH","note":"The wind took some shingles off the garage. No water inside yet."},
    {"name":"Maeve Collins","at":655,"service":"Roof replacement","urgency":"flexible","source":"website_form","address":"37 Fennel Ct, Dublin, OH","note":"Our roof is from 1999. We would like a price before spring."},
    {"name":"Andre Whitlock","at":732,"service":"Gutter repair","urgency":"flexible","source":"phone","address":"509 Quarry Bend, Grove City, OH","note":"Back gutter has come loose. He asked for a call in the morning."},
    {"name":"Priya Raman","at":6,"service":"Roof inspection","urgency":"soon","source":"website_form","address":"66 Tanager Way, Columbus, OH","note":"Our insurer wants a roof report before renewal."}
  ]';
  -- Quotes without an answer that end soon, or have ended. "ends" is days from today.
  ending constant jsonb := '[
    {"name":"Bettina Crowe","ends":-1,"service":"Leak repair","total":118000,"address":"15 Fennel Ct, Dublin, OH","note":"The leak comes back every winter."},
    {"name":"Neil Stratton","ends":0,"service":"Roof replacement","total":1684000,"address":"260 Quarry Bend, Columbus, OH","note":"I need a price for the house only."},
    {"name":"Samuel Adeyemi","ends":4,"service":"Gutter repair","total":142500,"address":"830 Hollis Ave, Columbus, OH","note":"All four sides, about 180 feet."}
  ]';
  -- Today and the next days. "at" is a time today, plus "in" days. "who" is a technician, or nobody.
  planned constant jsonb := '[
    {"kind":"job","name":"Curtis Boyle","at":"08:00","in":0,"who":1,"service":"Storm damage repair","total":312000,"address":"93 Larkhill Dr, Grove City, OH","note":"The ridge cap blew off."},
    {"kind":"job","name":"Fatima Rahal","at":"08:30","in":0,"who":2,"service":"Roof replacement","total":1428000,"address":"1177 Alder Pl, Westerville, OH","note":"The roof is from 1999. Time for a new one."},
    {"kind":"visit","name":"Ingrid Solberg","at":"09:00","in":0,"service":"Leak repair","address":"402 Wren Hollow, Upper Arlington, OH","note":"Damp patch by the chimney."},
    {"kind":"visit","name":"Leon Marchetti","at":"11:30","in":0,"service":"Roof replacement","address":"2301 Old Mill Rd, Dublin, OH","note":"Comparing three companies. Metal or shingle?"},
    {"kind":"job","name":"Ruth Abernathy","at":"13:00","in":0,"service":"Leak repair","total":86000,"address":"18 Brindle Ln, Worthington, OH","note":"The home inspection found cracked flashing."},
    {"kind":"visit","name":"Jamal Pettway","at":"15:00","in":0,"service":"Gutter repair","address":"745 Copperfield St, Columbus, OH","note":"I want guards fitted too if the price is fair."},
    {"kind":"job","name":"Yusuf Demir","at":"08:00","in":3,"service":"Gutter repair","total":97500,"address":"58 Sorrel Rd, Hilliard, OH","note":"The gutter leaks at both corners."}
  ]';
begin
  if me is null or exists (select 1 from public.member where user_id = me) then return; end if;
  insert into public.business (owner_id, name, phone, time_zone, services, clock_offset) values (me, 'Harrow & Pike Roofing', '+16145550142', zone, services, seven - now()) returning id into b;
  insert into public.member (user_id, business_id, role) values (me, b, 'owner');
  insert into public.technician (business_id, name) values (b, 'Inez Moreno') returning array[id] into team;
  insert into public.technician (business_id, name) values (b, 'Tomas Lind') returning team || id into team;
  insert into public.technician (business_id, name) values (b, 'Ray Okoro') returning team || id into team;

  for d in reverse 90..1 loop
    v_day := today - d;
    per_day := case extract(isodow from v_day) when 7 then 1 when 6 then 2 else 3 end + (public.dice(d, 'more') < 0.4)::int + (d < 34 and public.dice(d, 'busy') < 0.5)::int;
    for i in 1..per_day loop
      n := n + 1;
      v_day := today - d;
      svc := services[case when public.dice(n, 'service') < 0.3 then 1 when public.dice(n, 'service') < 0.5 then 2 when public.dice(n, 'service') < 0.66 then 3 when public.dice(n, 'service') < 0.82 then 4 else 5 end];
      p := public.dice(n, 'source') - (90 - d) * 0.0012; -- The receptionist brings a little more each week.
      src := case when p < 0.2 then 'ai_receptionist' when p < 0.65 then 'website_form' when p < 0.86 then 'phone' else 'referral' end;
      urg := case when public.dice(n, 'urgency') < 0.12 then 'emergency' when public.dice(n, 'urgency') < 0.5 then 'soon' else 'flexible' end;
      who := firsts[1 + n * 7 % 41] || ' ' || lasts[1 + n * 11 % 43];
      note := notes -> svc ->> (n % 3);
      made := (v_day + time '06:10' + make_interval(mins => (public.dice(n, 'minute') * (case when d = 1 then 540 else 900 end))::int)) at time zone zone;
      hr := extract(hour from made at time zone zone);
      -- In working hours an answer takes minutes. In the evening it waits for the next morning.
      replied := case when hr between 7 and 17 then made + make_interval(mins => 3 + (public.dice(n, 'reply') ^ 2 * (case when d > 33 then 150 else 70 end))::int)
        when hr < 7 then (v_day + time '07:20' + make_interval(mins => (public.dice(n, 'reply') * 60)::int)) at time zone zone
        else (v_day + 1 + time '07:15' + make_interval(mins => (public.dice(n, 'reply') * 80)::int)) at time zone zone end;
      p := public.dice(n, 'stage');
      stage := case when p < 0.05 then 'silent' when p < 0.4 then 'talked' else 'booked' end;
      asked := case when public.dice(n, 'asked') < 0.6 then replied + make_interval(mins => 10 + (public.dice(n, 'asked') * 80)::int) else (((replied at time zone zone)::date + 1) + time '08:30' + make_interval(mins => (public.dice(n, 'asked at') * 480)::int)) at time zone zone end;
      v_day := (asked at time zone zone)::date + 1 + (public.dice(n, 'visit') * 4)::int;
      if v_day = today then v_day := v_day + 1; end if; -- Today's plan is written by hand, below.
      visit := (v_day + make_time(8 + (public.dice(n, 'visit hour') * 8)::int, 0, 0)) at time zone zone;
      v_day := today - d;
      if stage = 'booked' and asked >= seven then stage := 'talked'; end if;

      insert into public.customer (business_id, name, phone, email, address, contact_consent, created_at)
      values (b, who, '+1' || areas[1 + n / 100] || '555' || lpad((100 + n % 100)::text, 4, '0'), lower(replace(who, ' ', '.')) || '@example.com',
        (112 + n * 137 % 1900) || ' ' || streets[1 + n * 3 % 11] || ', ' || towns[1 + n * 5 % 7] || ', OH', true, made) returning id into c;
      insert into public.lead (business_id, customer_id, source, service, urgency, status, created_at)
      values (b, c, src, svc, urg, case when stage = 'silent' then 'lost' when stage = 'booked' then 'booked' when d < 6 then 'contacted' else 'lost' end, made) returning id into l;
      insert into public.message (business_id, lead_id, direction, channel, body, sent_at) values (b, l, 'inbound', case when src in ('website_form', 'ai_receptionist') then src else 'phone' end, note, made);
      if stage = 'silent' then continue; end if;
      insert into public.message (business_id, lead_id, direction, channel, body, sent_at) values (b, l, 'outbound', case when src in ('phone', 'referral') then 'phone' else 'text' end,
        case when src in ('phone', 'referral') then 'Called back and talked it through.' else 'Thanks for getting in touch. We can come and look this week. Which day suits you?' end, replied);
      if stage <> 'booked' then continue; end if;

      cancelled := public.dice(n, 'visit cancelled') < 0.08;
      insert into public.appointment (business_id, lead_id, starts_at, ends_at, status, created_at)
      values (b, l, visit, visit + interval '1 hour', case when cancelled then 'cancelled' when visit < seven then 'done' else 'booked' end, asked);
      if cancelled then update public.lead set status = 'lost' where id = l; continue; end if;
      quoted := case when public.dice(n, 'quoted') < 0.5 then (((visit at time zone zone)::date) + time '17:15' + make_interval(mins => (public.dice(n, 'quoted at') * 90)::int)) at time zone zone
        else (((visit at time zone zone)::date + 1) + time '09:00' + make_interval(mins => (public.dice(n, 'quoted at') * 420)::int)) at time zone zone end;
      if quoted >= seven then continue; end if;
      if public.dice(n, 'no quote') < 0.12 then update public.lead set status = 'lost' where id = l; continue; end if;

      k := array_position(services, svc);
      v_total := (low[k] + (public.dice(n, 'total') ^ 1.4) * (high[k] - low[k]))::bigint / 10 * 1000;
      decided := (((quoted at time zone zone)::date + 1 + (public.dice(n, 'decided') * 8)::int) + time '08:30' + make_interval(mins => (public.dice(n, 'decided at') * 620)::int)) at time zone zone;
      if decided >= seven then
        insert into public.quote (business_id, lead_id, status, total_cents, valid_until, created_at) values (b, l, 'sent', v_total, (quoted at time zone zone)::date + 28, quoted) returning id into q;
        update public.lead set status = 'quoted' where id = l;
      else
        paid := public.dice(n, 'won') < 0.56;
        insert into public.quote (business_id, lead_id, status, total_cents, valid_until, created_at, decided_at) values (b, l, case when paid then 'won' else 'lost' end, v_total, (quoted at time zone zone)::date + 28, quoted, decided) returning id into q;
        update public.lead set status = case when paid then 'won' else 'lost' end where id = l;
      end if;
      insert into public.quote_line (business_id, quote_id, description, quantity, unit_price_cents) values (b, q, 'Labor', 1, v_total * 55 / 100), (b, q, 'Materials', 1, v_total - v_total * 55 / 100);
      if decided >= seven or not paid then continue; end if;

      -- A deposit on the day of the answer, the rest after the job. A cancelled job gets its deposit back.
      deposit := v_total * 3 / 10;
      settled := decided + interval '35 minutes';
      if public.dice(n, 'card') < 0.07 then insert into public.payment (business_id, quote_id, amount_cents, status, provider_reference) values (b, q, deposit, 'failed', 'demo_' || n || '_0'); end if;
      insert into public.payment (business_id, quote_id, amount_cents, status, provider_reference, settled_at) values (b, q, deposit, case when settled < seven then 'succeeded' else 'pending' end, 'demo_' || n || '_1', case when settled < seven then settled end);
      cancelled := public.dice(n, 'job cancelled') < 0.07;
      v_day := (decided at time zone zone)::date + 3 + (public.dice(n, 'job') * 12)::int;
      if v_day = today then v_day := v_day + 1; end if;
      if extract(isodow from v_day) = 7 then v_day := v_day + 1; end if;
      if v_day = today then v_day := v_day + 1; end if;
      job_at := (v_day + time '08:00') at time zone zone;
      insert into public.job (business_id, quote_id, technician_id, scheduled_at, status) values (b, q, team[1 + n % 3], job_at, case when cancelled then 'cancelled' when job_at < seven then 'completed' else 'scheduled' end);
      settled := decided + interval '2 days';
      if cancelled and settled < seven then insert into public.payment (business_id, quote_id, kind, amount_cents, status, provider_reference, settled_at) values (b, q, 'refund', deposit, 'succeeded', 'demo_' || n || '_r', settled); end if;
      settled := ((v_day + 1 + (public.dice(n, 'balance') * 3)::int) + time '09:00' + make_interval(mins => (public.dice(n, 'balance at') * 600)::int)) at time zone zone;
      if not cancelled and job_at < seven then insert into public.payment (business_id, quote_id, amount_cents, status, provider_reference, settled_at) values (b, q, v_total - deposit, case when settled < seven then 'succeeded' else 'pending' end, 'demo_' || n || '_2', case when settled < seven then settled end); end if;
    end loop;
  end loop;

  n := 0;
  for j in select * from jsonb_array_elements(waiting || ending || planned) loop
    n := n + 1; who := j ->> 'name'; svc := j ->> 'service';
    stage := case when j ? 'ends' then 'quoted' when j ->> 'kind' = 'job' then 'won' when j ->> 'kind' = 'visit' then 'booked' else 'new' end;
    made := case stage when 'new' then seven - make_interval(mins => (j ->> 'at')::int) when 'quoted' then seven - make_interval(days => 27 + n % 3, hours => -4) when 'won' then seven - make_interval(days => 16 + n % 5, hours => -3) else seven - make_interval(days => 3 + n % 3, hours => -5) end;
    replied := made + make_interval(mins => 8 + n * 3);
    insert into public.customer (business_id, name, phone, email, address, contact_consent, created_at)
    values (b, who, '+1380555' || lpad((100 + n)::text, 4, '0'), lower(replace(who, ' ', '.')) || '@example.com', j ->> 'address', true, made) returning id into c;
    insert into public.lead (business_id, customer_id, source, service, urgency, status, created_at)
    values (b, c, coalesce(j ->> 'source', (array['website_form', 'phone', 'ai_receptionist'])[1 + n % 3]), svc, coalesce(j ->> 'urgency', 'soon'), stage, made) returning id, source into l, src;
    insert into public.message (business_id, lead_id, direction, channel, body, sent_at) values (b, l, 'inbound', case when src in ('website_form', 'ai_receptionist') then src else 'phone' end, j ->> 'note', made);
    if stage = 'new' then continue; end if;
    insert into public.message (business_id, lead_id, direction, channel, body, sent_at) values (b, l, 'outbound', 'text', 'Thanks for getting in touch. We can come and look this week. Which day suits you?', replied);
    if stage = 'booked' then
      visit := (today + (j ->> 'at')::time) at time zone zone;
      insert into public.appointment (business_id, lead_id, starts_at, ends_at, created_at) values (b, l, visit, visit + interval '1 hour', replied + interval '3 hours');
      continue;
    end if;
    visit := (((made at time zone zone)::date + 2) + time '10:00') at time zone zone;
    quoted := visit + interval '5 hours';
    insert into public.appointment (business_id, lead_id, starts_at, ends_at, status, created_at) values (b, l, visit, visit + interval '1 hour', 'done', replied + interval '3 hours');
    v_total := (j ->> 'total')::bigint;
    insert into public.quote (business_id, lead_id, status, total_cents, valid_until, created_at, decided_at)
    values (b, l, case when stage = 'won' then 'won' else 'sent' end, v_total, today + coalesce((j ->> 'ends')::int, 14), quoted, case when stage = 'won' then quoted + interval '4 days' end) returning id into q;
    insert into public.quote_line (business_id, quote_id, description, quantity, unit_price_cents) values (b, q, 'Labor', 1, v_total * 55 / 100), (b, q, 'Materials', 1, v_total - v_total * 55 / 100);
    if stage = 'won' then
      v_day := today + (j ->> 'in')::int;
      if v_day > today and extract(isodow from v_day) = 7 then v_day := v_day + 1; end if;
      insert into public.payment (business_id, quote_id, amount_cents, status, provider_reference, settled_at) values (b, q, v_total * 3 / 10, 'succeeded', 'demo_plan_' || n, quoted + interval '97 hours');
      insert into public.job (business_id, quote_id, technician_id, scheduled_at) values (b, q, case when j ? 'who' then team[(j ->> 'who')::int] end, (v_day + (j ->> 'at')::time) at time zone zone);
    end if;
  end loop;
end $$;

revoke execute on function start_demo(), dice(int, text) from public, anon, authenticated;
grant execute on function start_demo() to authenticated;
