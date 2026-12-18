begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Session-scoped test identities and helpers for existing, shared and empty homes.
create function pg_temp.x(n integer) returns uuid language sql immutable as $$
  select ('ac360000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid;
$$;
create function pg_temp.login(n integer) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.x(n),'role','authenticated',
    'session_id',pg_temp.x(100+n))::text,true);
$$;
create function pg_temp.d(model text) returns uuid language sql as $$
  select id from public.devices where home_id = pg_temp.x(201) and model_device_id = model;
$$;
-- Use precisely the owner-authenticated catalog from Preview 140.
create function pg_temp.prepare_v5(target uuid) returns void language plpgsql as $$
begin
  perform create_model_simulation_v1(target);
  perform append_model_room_doors(target);
  perform append_model_bedroom_treatments(target);
  perform append_model_pedestrian_gate(target);
  perform apply_model_plan_labels(target);
  perform append_model_estate_cameras(target);
end;
$$;

insert into auth.users(id,email,email_confirmed_at)
  select pg_temp.x(n),'garden-'||n||'@qa.invalid',now() from generate_series(1,4)n;
insert into auth.sessions(id,user_id,created_at) select pg_temp.x(100+n),pg_temp.x(n),now() from generate_series(1,4)n;
insert into homes(id,owner_id,name) select pg_temp.x(200+n),pg_temp.x(1),'Garden '||n from generate_series(1,3)n;
insert into home_members(home_id,user_id,role) select pg_temp.x(200+n),pg_temp.x(1),'owner' from generate_series(1,3)n;
insert into home_members(home_id,user_id,role) values
  (pg_temp.x(201),pg_temp.x(2),'member'),(pg_temp.x(201),pg_temp.x(3),'guest'),(pg_temp.x(201),pg_temp.x(4),'tenant');
select pg_temp.login(1);
select pg_temp.prepare_v5(pg_temp.x(201));
insert into room_members(room_id,user_id,role)
  select id,pg_temp.x(3),'guest' from rooms where home_id = pg_temp.x(201) and model_room_id = 'grounds';
update devices set name = 'Side garden' where id = pg_temp.d('garden-camera');
insert into household_simulation_homes(home_id) values (pg_temp.x(201));
insert into household_simulation_devices(device_id,home_id,model_device_id,state,revision)
  select id,home_id,model_device_id,'{"on":false,"level":60,"settings":{"nightVision":false}}',7
  from devices where id = pg_temp.d('garden-camera');

select append_model_lower_level(pg_temp.x(201));
select append_model_lower_level(pg_temp.x(201));
select ok(not exists (
  select 1 from unnest(array['anon','authenticated','service_role']) consumer
  where has_function_privilege(consumer,'public.append_model_lower_level(uuid)','execute')
    or has_function_privilege(consumer,'public.model_lower_level_rooms()','execute')
    or has_function_privilege(consumer,'public.model_lower_level_devices()','execute')
    or has_function_privilege(consumer,'public.household_simulation_schema_v5()','execute')
    or has_function_privilege(consumer,'public.household_simulation_schema()','execute')
    or has_function_privilege(consumer,'public.simulation_device_room_catalog()','execute')
), 'the upgrade and placement helpers remain private');
select ok((select catalog_version = 6 and room_count = 26 and device_count = 174 from model_simulation_setups
  where home_id = pg_temp.x(201)), 'v5 advances once');
select is((select count(*) from rooms where home_id = pg_temp.x(201)),26::bigint,'six new rooms');
select is((select count(*) from devices where home_id = pg_temp.x(201)),174::bigint,'no duplicates on retry');
select is((select count(*) from devices d join rooms r on r.id = d.room_id and r.home_id = d.home_id
  join jsonb_array_elements(public.model_lower_level_devices()) c on d.model_device_id = c->>'id'
  join household_simulation_devices s on s.home_id = d.home_id and s.device_id = d.id
  where d.home_id = pg_temp.x(201) and d.simulation_only and d.metadata->>'catalogVersion' = '6'
    and r.model_room_id = c->>'roomId' and d.name = c->>'name' and d.kind = c->>'kind'
    and s.revision = 1 and s.state = jsonb_build_object('on', c->'defaultOn', 'level', c->'defaultLevel')
    and valid_household_simulation_state(d.kind,s.state)),32::bigint,'only new simulation rows get revision one and exact defaults');
select ok((select d.name = 'Side garden' and s.revision = 7 and s.state->'settings' = '{"nightVision":false}'::jsonb
  from devices d join household_simulation_devices s on s.device_id = d.id where d.id = pg_temp.d('garden-camera')),
  'custom name, setting and revision survive');
select is((select count(*) from device_state s join devices d on d.id = s.device_id where d.home_id = pg_temp.x(201)),
  0::bigint,'no physical observations');
select is((select count(*) from room_members m join rooms r on r.id = m.room_id where r.home_id = pg_temp.x(201)),
  1::bigint,'no additional grants');
select ok((select bool_and(can_control_household_simulation_device(id)) from devices
  where home_id = pg_temp.x(201) and metadata->>'catalogVersion' = '6'),'owner controls every lower-level device');
select ok(not valid_household_simulation_state('privacy-glass','{"on":false,"level":100,"settings":{"openPercent":100}}'),
  'a film cannot receive settings from a door or blind');
select ok(valid_household_simulation_state('privacy-glass','{"on":false,"level":100,"settings":{"lastAction":"privacy-glass-frost"}}')
  and not valid_household_simulation_state('privacy-glass','{"on":true,"level":100,"settings":{"lastAction":"gate-open"}}'),
  'a film accepts only its own last actions');
select pg_temp.login(3);
set local role authenticated;
select is((select count(*) from rooms where home_id = pg_temp.x(201) and model_room_id like 'lower-%'),0::bigint,
  'a grounds-only grant has no garden suite registry access');
select is(jsonb_array_length(get_household_simulation(pg_temp.x(201))->'devices'),0,'no leaked lower-level live readings');
reset role;
select pg_temp.login(2);
select ok(can_control_household_simulation_device(pg_temp.d('lower-bedroom-door')),'member can operate an internal sliding door');
select ok(not can_control_household_simulation_device(pg_temp.d('lower-lounge-door'))
  and not can_control_household_simulation_device(pg_temp.d('lower-kitchen-door')), 'entry and terrace retain exterior permissions');
insert into room_members(room_id,user_id,role)
  select id,pg_temp.x(4),'tenant' from rooms where home_id = pg_temp.x(201) and model_room_id = 'lower-guest';
select pg_temp.login(4);
select ok(can_control_household_simulation_device(pg_temp.d('lower-guest-door'))
  and not can_control_household_simulation_device(pg_temp.d('lower-bedroom-door')), 'tenant controls assigned room only');
set local role authenticated;
select lives_ok($$select patch_household_simulation(pg_temp.x(201),pg_temp.x(501),pg_temp.x(901),'command',
  jsonb_build_array(jsonb_build_object('deviceId',pg_temp.d('lower-guest-light'),'modelDeviceId','lower-guest-light',
  'expectedRevision',1,'state',jsonb_build_object('on',true,'level',31))))$$,'tenant dims the garden guest room');
reset role;
-- A tenant can switch the film independently of the curtains in the assigned room.
insert into room_members(room_id,user_id,role)
  select id,pg_temp.x(4),'tenant' from rooms where home_id = pg_temp.x(201) and model_room_id = 'lower-bedroom';
select ok(can_control_household_simulation_device(pg_temp.d('lower-bedroom-glass'))
  and not can_control_household_simulation_device(pg_temp.d('lower-lounge-glass')), 'privacy is scoped to the room grant');
set local role authenticated;
select lives_ok($$select patch_household_simulation(pg_temp.x(201),pg_temp.x(502),pg_temp.x(901),'command',
  jsonb_build_array(jsonb_build_object('deviceId',pg_temp.d('lower-bedroom-glass'),'modelDeviceId','lower-bedroom-glass',
  'expectedRevision',1,'state',jsonb_build_object('on',false,'level',100))))$$,'tenant frosts the bedroom film');
reset role;
select pg_temp.login(1);
delete from devices where id = pg_temp.d('lower-bedroom-light');
select create_model_simulation(pg_temp.x(201));
select ok((select revision = 2 and state = '{"on":false,"level":100}' from household_simulation_devices
  where device_id = pg_temp.d('lower-bedroom-glass')), 'retry retains the frosted bedroom');
select is((select count(*) from household_simulation_devices where home_id = pg_temp.x(201)
  and model_device_id in ('lower-lounge-glass','lower-bedroom-curtains') and revision = 1 and state = '{"on":true,"level":100}'),
  2::bigint,'lounge film and bedroom curtains remain unchanged');
select ok(pg_temp.d('lower-bedroom-light') is null,'owner retry leaves a removed light absent');
select ok((select revision = 2 and state = '{"on":true,"level":31}' from household_simulation_devices
  where device_id = pg_temp.d('lower-guest-light')), 'owner retry preserves tenant changes');

-- Placement remains room-relative, including directly below upper rooms.
select ok(valid_simulation_device_placement('{"version":1,"templateId":"master-light","modelRoomId":"lower-bedroom",
  "position":[1.1,2.61,-2.8],"rotationY":0,"mount":"ceiling"}','light'),'lower ceiling accepts an in-bounds fixture');
select ok(not valid_simulation_device_placement('{"version":1,"templateId":"master-light","modelRoomId":"lower-bedroom",
  "position":[1.1,2.61,-8],"rotationY":0,"mount":"ceiling"}','light'),'lower fixture cannot cross into the lounge');

-- A prior binding cannot be reused as an implicit permission grant.
select pg_temp.prepare_v5(pg_temp.x(202));
insert into rooms(home_id,name,model_room_id) values (pg_temp.x(202),'Private room','lower-guest');
insert into devices(home_id,room_id,name,kind,model_device_id)
  select home_id,id,'Physical lamp','light','lower-bedroom-light'
  from rooms where home_id = pg_temp.x(202) and model_room_id = 'living';
select append_model_lower_level(pg_temp.x(202));
select is((select count(*) from devices d join rooms r on r.id = d.room_id
  where r.home_id = pg_temp.x(202) and r.model_room_id = 'lower-guest'),0::bigint,
  'no new devices on an already bound private room');
select ok((select not simulation_only and name = 'Physical lamp' from devices
  where home_id = pg_temp.x(202) and model_device_id = 'lower-bedroom-light'),'existing physical binding survives');
select is((select count(*) from household_simulation_devices where home_id = pg_temp.x(202)),0::bigint,'sharing stays off');

-- Rehearse the original 172-device v6 preview with a custom lounge and a removed bedroom lamp.
delete from devices where home_id = pg_temp.x(202) and (
  model_device_id in ('lower-bedroom-glass','lower-bedroom-bedside') or model_device_id like 'lower-lounge-%');
update model_simulation_setups set device_count = 172 where home_id = pg_temp.x(202);
select append_model_lower_level(pg_temp.x(202));
select append_model_lower_level(pg_temp.x(202));
select is((select device_count from model_simulation_setups where home_id = pg_temp.x(202)),174,'early v6 upgrades only once');
select is((select array_agg(model_device_id) from devices where home_id = pg_temp.x(202)
  and (kind = 'privacy-glass' or model_device_id = 'lower-bedroom-bedside')),array['lower-bedroom-glass'],
  'early v6 only receives film in confirmed simulation rooms and preserves removed devices');
delete from devices where home_id = pg_temp.x(202) and model_device_id = 'lower-bedroom-glass';
select append_model_lower_level(pg_temp.x(202));
select ok(not exists(select 1 from devices where home_id = pg_temp.x(202) and kind = 'privacy-glass'),
  'retry respects a removed privacy film');
select append_model_lower_level(pg_temp.x(203));
select is((select count(*) from rooms where home_id = pg_temp.x(203)),0::bigint,'unprepared home stays empty');
select * from finish();
rollback;
