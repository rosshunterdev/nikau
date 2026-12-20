-- Demo database reset (SCRUM-163). Wipes the app data and loads fictional demo data.
-- The "demo-reset" workflow runs it every night. To run it by hand:
--   psql "<demo database URL>" -v demo_password='<demo login password>' -f supabase/demo/reset.sql
--
-- DELETES every organisation, staff profile, client, provider, activity, lead and matching log row.
-- Only run it against the demo database. Suburbs and tags come from migrations and are kept.
--
-- All or nothing: if any step or the checks at the end fail, nothing changes.
-- Everyone and everything below is made up. Contact details in the catalogue use example.com.

\set ON_ERROR_STOP on

\if :{?demo_password}
\else
  do $$ begin raise exception 'Set the demo login password: psql ... -v demo_password=...'; end $$;
\endif

begin;

---------------------------------------------------------------------------------------------------
-- 1. Clear the app data. Every table is named, so a new table that points at one of these
--    makes the reset fail loudly instead of being emptied without anyone noticing.
truncate
  public.leads, public.matching_log,
  public.client_availability, public.client_interests, public.client_assignments, public.clients,
  public.activity_tags, public.activity_sessions, public.activities, public.providers,
  public.profiles, public.organisations;

---------------------------------------------------------------------------------------------------
-- 2. The two demo logins, made again every night so the password is always the one the demo
--    site's buttons use, even if a visitor changed it.
delete from auth.users
where id in ('b9000000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-000000000002')
   or lower(email) in ('demo.coordinator@example.com', 'demo.worker@example.com');

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
  u.email, extensions.crypt(:'demo_password', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', ''
from (values
  ('b9000000-0000-0000-0000-000000000001'::uuid, 'demo.coordinator@example.com'),
  ('b9000000-0000-0000-0000-000000000002'::uuid, 'demo.worker@example.com')
) as u (id, email);

-- Email sign-in also needs an identity row per login
insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email), 'email', now(), now()
from auth.users u
where u.id in ('b9000000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-000000000002');

insert into public.organisations (organisation_id, name) values
  ('a9000000-0000-0000-0000-000000000001', 'Nīkau Demo');

insert into public.profiles (user_id, first_name, last_name, role, organisation_id) values
  ('b9000000-0000-0000-0000-000000000001', 'Demo', 'Coordinator', 'coordinator',    'a9000000-0000-0000-0000-000000000001'),
  ('b9000000-0000-0000-0000-000000000002', 'Demo', 'Worker',      'support_worker', 'a9000000-0000-0000-0000-000000000001');

---------------------------------------------------------------------------------------------------
-- 3. The shared catalogue: the same providers and activities as local development
\ir ../seeds/catalogue.sql

---------------------------------------------------------------------------------------------------
-- 4. Six clients, created by the coordinator (a trigger assigns the creator to each one).
--    The first three are also assigned to the support worker, so the worker sees three and the
--    coordinator sees all six. Review dates count back from today, so they always look recent.
insert into public.clients (
  client_id, organisation_id, preferred_name, suburb_id, travel_range_minutes, birth_year,
  max_physical_demand, max_sensory_load, support_needed, needs_step_free, sensory_hard_limit,
  participation_notes, physical_notes, sensory_notes, max_cost, goals, transport, contributors,
  last_reviewed_with_client, reviewed_by, created_by
)
select v.client_id::uuid, 'a9000000-0000-0000-0000-000000000001', v.name, s.suburb_id,
       v.travel::integer, v.born::integer,
       v.phys::public.level, v.sens::public.level, v.support::public.support_needed,
       v.step_free::boolean, v.hard_limit::boolean,
       v.participation, v.physical, v.sensory, v.max_cost::numeric, v.goals::text[],
       v.transport::public.client_transport[], v.contributors::public.contributor[],
       current_date - v.reviewed_days_ago::integer,
       case when v.reviewed_days_ago is null then null else 'b9000000-0000-0000-0000-000000000001'::uuid end,
       'b9000000-0000-0000-0000-000000000001'
from (values
  ('c9000000-0000-0000-0000-000000000001', 'Sam', 'Newtown', '40', '1998',
   'high', 'low', 'worker_present', 'false', 'true',
   'Likes to know the plan and who will be there before trying something new.',
   'Active and happy walking for an hour or more.',
   'Busy, noisy rooms get tiring fast. Quiet or outdoor spaces work best.',
   '10', '{"Meet people outside home","Spend more time outdoors"}',
   '{bus_train_with_worker}', '{client,support_worker}', '21'),

  ('c9000000-0000-0000-0000-000000000002', 'Tama', 'Kilbirnie', '20', '1987',
   'high', 'high', 'own', 'false', 'false',
   'Confident going alone once a place is familiar. Enjoys some friendly competition.',
   'Fit and swims most weeks.',
   null,
   '15', '{"Build fitness","Join a regular group"}',
   '{bus_train_alone}', '{client}', '45'),

  ('c9000000-0000-0000-0000-000000000003', 'Leilani', 'Petone', '25', '2001',
   'medium', 'medium', 'one_to_one', 'false', 'false',
   'Does best with the same worker each time and a short chat beforehand about what to expect.',
   null,
   'Fine with some noise if there is somewhere quieter to step out to.',
   '25', '{"Learn to cook simple meals","Make a friend with similar interests"}',
   '{worker_drives}', '{client,family_whanau,support_worker}', '10'),

  ('c9000000-0000-0000-0000-000000000004', 'Ngaio', 'Johnsonville', '15', '1962',
   'low', 'low', 'worker_present', 'true', 'false',
   'Keen to keep learning. Prefers small groups and daytime sessions.',
   'Uses a walker. Needs step-free access and somewhere to sit.',
   null,
   '5', '{"Stay in touch with family online","Get out of the house every week"}',
   '{mobility_taxi}', '{client,family_whanau}', '60'),

  ('c9000000-0000-0000-0000-000000000005', 'Ben', 'Te Aro', '20', '2005',
   'medium', 'high', 'own', 'false', 'false',
   'Creative and quick to join in. Likes a clear start and finish time.',
   null,
   'Comfortable with loud music and busy rooms.',
   '10', '{"Try performing in front of people","Meet people of a similar age"}',
   '{bus_train_alone}', '{client,coordinator}', null),

  ('c9000000-0000-0000-0000-000000000006', 'Hana', 'Naenae', '30', '1979',
   'medium', 'medium', 'worker_present', null, 'false',
   'Wants to reconnect with culture and community. A bit nervous with new groups at first.',
   null,
   null,
   '10', '{"Reconnect with culture","Feel part of a community"}',
   '{bus_train_with_worker}', '{client,support_worker}', '30')
) as v(client_id, name, suburb, travel, born,
       phys, sens, support, step_free, hard_limit,
       participation, physical, sensory,
       max_cost, goals,
       transport, contributors, reviewed_days_ago)
join public.suburbs s on s.name = v.suburb;

insert into public.client_assignments (client_id, user_id, assigned_by)
select c.client_id, 'b9000000-0000-0000-0000-000000000002', 'b9000000-0000-0000-0000-000000000001'
from public.clients c
where c.client_id in ('c9000000-0000-0000-0000-000000000001',
                      'c9000000-0000-0000-0000-000000000002',
                      'c9000000-0000-0000-0000-000000000003');

-- Interests, looked up by tag name
insert into public.client_interests (client_id, tag_id)
select v.client_id::uuid, t.tag_id
from (values
  ('c9000000-0000-0000-0000-000000000001', 'Gardening'),
  ('c9000000-0000-0000-0000-000000000001', 'Animals'),
  ('c9000000-0000-0000-0000-000000000001', 'Outdoors and nature'),
  ('c9000000-0000-0000-0000-000000000002', 'Swimming and water'),
  ('c9000000-0000-0000-0000-000000000002', 'Sport and fitness'),
  ('c9000000-0000-0000-0000-000000000002', 'Social and board games'),
  ('c9000000-0000-0000-0000-000000000003', 'Cooking'),
  ('c9000000-0000-0000-0000-000000000003', 'Learning and classes'),
  ('c9000000-0000-0000-0000-000000000003', 'Music'),
  ('c9000000-0000-0000-0000-000000000004', 'Technology'),
  ('c9000000-0000-0000-0000-000000000004', 'Learning and classes'),
  ('c9000000-0000-0000-0000-000000000004', 'Writing'),
  ('c9000000-0000-0000-0000-000000000005', 'Drama and performance'),
  ('c9000000-0000-0000-0000-000000000005', 'Music'),
  ('c9000000-0000-0000-0000-000000000005', 'Gaming'),
  ('c9000000-0000-0000-0000-000000000006', 'Culture and te ao Māori'),
  ('c9000000-0000-0000-0000-000000000006', 'Dance'),
  ('c9000000-0000-0000-0000-000000000006', 'Music')
) as v(client_id, tag_name)
join public.tags t on t.name = v.tag_name;

-- When each client is free. Each has at least one slot that lines up with a catalogue session.
insert into public.client_availability (client_id, day, slot) values
  ('c9000000-0000-0000-0000-000000000001', 'tue', 'morning'),
  ('c9000000-0000-0000-0000-000000000001', 'wed', 'morning'),
  ('c9000000-0000-0000-0000-000000000001', 'sat', 'morning'),
  ('c9000000-0000-0000-0000-000000000002', 'wed', 'morning'),
  ('c9000000-0000-0000-0000-000000000002', 'fri', 'afternoon'),
  ('c9000000-0000-0000-0000-000000000002', 'sun', 'afternoon'),
  ('c9000000-0000-0000-0000-000000000003', 'mon', 'evening'),
  ('c9000000-0000-0000-0000-000000000003', 'thu', 'evening'),
  ('c9000000-0000-0000-0000-000000000004', 'tue', 'morning'),
  ('c9000000-0000-0000-0000-000000000004', 'tue', 'afternoon'),
  ('c9000000-0000-0000-0000-000000000004', 'fri', 'morning'),
  ('c9000000-0000-0000-0000-000000000005', 'wed', 'evening'),
  ('c9000000-0000-0000-0000-000000000005', 'sat', 'morning'),
  ('c9000000-0000-0000-0000-000000000006', 'thu', 'evening'),
  ('c9000000-0000-0000-0000-000000000006', 'sat', 'morning');

---------------------------------------------------------------------------------------------------
-- 5. A few days of matching history, so the coordinator's matching log has something to show.
--    Performance and outcome only, no client details (same as the real log).
insert into public.matching_log (
  request_id, requested_at, called_as, response_ms, result, fallback_shown,
  organisation_id, requested_by, candidate_count, leads_shown, model_ms, dropped_count
) values
  ('99000000-0000-0000-0000-000000000001', now() - interval '6 days', 'http', 2140, 'success', false,
   'a9000000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-000000000002', 4, 3, 1710, 0),
  ('99000000-0000-0000-0000-000000000002', now() - interval '4 days', 'http', 1960, 'success', false,
   'a9000000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-000000000002', 3, 2, 1580, 0),
  ('99000000-0000-0000-0000-000000000003', now() - interval '2 days', 'http', 8000, 'timeout', true,
   'a9000000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-000000000001', 5, 0, null, null),
  ('99000000-0000-0000-0000-000000000004', now() - interval '1 day', 'http', 130, 'no_candidates', true,
   'a9000000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-000000000002', 0, 0, null, null);

-- Saved leads: two from AI matching (with the explanation kept) and one from a manual search
insert into public.leads (
  lead_id, client_id, activity_id, saved_by, saved_on, source,
  why_fits, why_doesnt_cover, why_ask, match_request_id
) values
  ('89000000-0000-0000-0000-000000000001', 'c9000000-0000-0000-0000-000000000001',
   'e1000000-0000-0000-0000-000000000002', 'b9000000-0000-0000-0000-000000000002',
   now() - interval '6 days', 'ai_match',
   'Sam wants more time outdoors and enjoys gardening. It runs on Saturday mornings, when Sam is free, and the street is quiet.',
   'Staff on site don''t assist, so Sam''s support worker would need to come along. Support workers attend free.',
   'Ask whether there is a toilet on site.',
   '99000000-0000-0000-0000-000000000001'),
  ('89000000-0000-0000-0000-000000000002', 'c9000000-0000-0000-0000-000000000001',
   'e1000000-0000-0000-0000-000000000008', 'b9000000-0000-0000-0000-000000000002',
   now() - interval '5 days', 'manual_search',
   null, null, null, null),
  ('89000000-0000-0000-0000-000000000003', 'c9000000-0000-0000-0000-000000000002',
   'e1000000-0000-0000-0000-000000000006', 'b9000000-0000-0000-0000-000000000002',
   now() - interval '4 days', 'ai_match',
   'Tama swims most weeks and wants to build fitness. The Wednesday morning session fits Tama''s week and costs $6, under the $15 limit.',
   'The pool hall is echoey with bright lights, the top of Tama''s comfortable sensory range.',
   'Ask whether the changing rooms have a hoist, and how far ahead to book.',
   '99000000-0000-0000-0000-000000000002');

---------------------------------------------------------------------------------------------------
-- 6. Checks. A name lookup that finds nothing (a suburb or tag renamed) drops rows without an
--    error, so count what arrived. Any failure undoes the whole reset.
do $$
begin
  if (select count(*) from public.profiles) <> 2 then
    raise exception 'Expected 2 demo staff profiles';
  end if;
  if (select count(*) from auth.identities
      where user_id in ('b9000000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-000000000002')) <> 2 then
    raise exception 'Expected an email identity for each demo login';
  end if;
  if (select count(*) from public.clients) <> 6 then
    raise exception 'Expected 6 clients: check the suburb names';
  end if;
  if (select count(*) from public.client_interests) <> 18 then
    raise exception 'Expected 18 client interests: check the tag names';
  end if;
  if (select count(*) from public.client_assignments
      where user_id = 'b9000000-0000-0000-0000-000000000002') <> 3 then
    raise exception 'Expected the support worker to be assigned 3 clients';
  end if;
  if not exists (select 1 from public.activities) then
    raise exception 'The catalogue did not load';
  end if;
end $$;

commit;

select
  (select count(*) from public.clients)    as clients,
  (select count(*) from public.activities) as activities,
  (select count(*) from public.leads)      as leads;
