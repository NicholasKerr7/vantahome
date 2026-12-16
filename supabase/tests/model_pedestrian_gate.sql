begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Local identities, JWTs and request IDs are isolated to this rolled-back suite.
create function pg_temp.x(n integer) returns uuid language sql immutable as $$
  select ('ac320000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid;
$$;
create function pg_temp.login(n integer) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.x(n),'role','authenticated',
    'session_id',pg_temp.x(100+n))::text,true);
$$;
create function pg_temp.device(model text) returns uuid language sql as $$
  select id from public.devices where home_id = pg_temp.x(201) and model_device_id = model;
$$;
-- Use the same single-device shared patch envelope as the on-screen controls.
create function pg_temp.move_gate(revision integer, level integer, intent text default 'command')
returns jsonb language sql as $$
  select public.patch_household_simulation(pg_temp.x(201),gen_random_uuid(),pg_temp.x(501),intent,
    jsonb_build_array(jsonb_build_object('modelDeviceId','side-gate','deviceId', pg_temp.device('side-gate'),
      'expectedRevision',revision,'state',jsonb_build_object('on',level > 0,'level',level))));
$$;

insert into auth.users(id,email,email_confirmed_at)
  select pg_temp.x(n),'walk-'||n||'@qa.invalid',now() from generate_series(1,4)n;
insert into auth.sessions(id,user_id,created_at) select pg_temp.x(100+n),pg_temp.x(n),now() from generate_series(1,4)n;
insert into homes(id,owner_id,name) select pg_temp.x(200+n),pg_temp.x(1),'Walk test '||n from generate_series(1,3)n;
insert into home_members(home_id,user_id,role) select pg_temp.x(200+n),pg_temp.x(1),'owner' from generate_series(1,3)n;
insert into home_members(home_id,user_id,role) values
  (pg_temp.x(201),pg_temp.x(2),'member'),(pg_temp.x(201),pg_temp.x(3),'guest'),(pg_temp.x(201),pg_temp.x(4),'tenant');
select pg_temp.login(1);

-- Recreate an already shared v3 household whose driveway gate is open.
select create_model_simulation_v1(pg_temp.x(201));
select append_model_room_doors(pg_temp.x(201));
select append_model_bedroom_treatments(pg_temp.x(201));
insert into household_simulation_homes(home_id) values (pg_temp.x(201));
insert into household_simulation_devices(device_id,home_id,model_device_id,state,revision)
  values (pg_temp.device('entry-gate'),pg_temp.x(201),'entry-gate','{"on":true,"level":100}',13);
select append_model_pedestrian_gate(pg_temp.x(201));
select ok(not has_function_privilege('authenticated','public.append_model_pedestrian_gate(uuid)','execute'),
  'the upgrade helper is private');
select is((select catalog_version from model_simulation_setups where home_id=pg_temp.x(201)),4,'v3 upgrades once');
select ok((select d.simulation_only and d.name='Pedestrian gate' and d.kind='door' and r.model_room_id='grounds'
  from devices d join rooms r on r.id=d.room_id where d.id=pg_temp.device('side-gate')),
  'the pedestrian gate is bound to the grounds as a simulated exterior door');
select ok((select state='{"on":false,"level":0}' and revision=1 from household_simulation_devices
  where device_id=pg_temp.device('side-gate')), 'the pedestrian gate starts closed even if the driveway is open');
select is((select count(*) from device_state where device_id=pg_temp.device('side-gate')),0::bigint,
  'no physical observations are created');

-- Visibility alone cannot grant exterior entry. The vehicle permission is distinct.
insert into room_members(room_id,user_id,role)
  select id,pg_temp.x(3),'guest' from rooms where home_id=pg_temp.x(201) and model_room_id='living';
insert into room_members(room_id,user_id,role)
  select id,pg_temp.x(4),'tenant' from rooms where home_id=pg_temp.x(201) and model_room_id='grounds';
select pg_temp.login(3);
select ok(not can_read_household_simulation_device(pg_temp.x(201),pg_temp.device('side-gate'),'side-gate'),
  'living room access does not expose the gate');
select pg_temp.login(4);
select ok(can_read_household_simulation_device(pg_temp.x(201),pg_temp.device('side-gate'),'side-gate'),
  'grounds assignment grants visibility');
select ok(not can_control_household_simulation_device(pg_temp.device('side-gate')),
  'grounds assignment alone does not grant entry');
insert into member_permission_overrides(home_id,user_id,permission,allowed,updated_by)
  values (pg_temp.x(201),pg_temp.x(2),'garage.open',true,pg_temp.x(1));
select pg_temp.login(2);
select ok(can_control_household_simulation_device(pg_temp.device('entry-gate')), 'vehicle permission applies to driveway');
set local role authenticated;
select throws_ok($$select pg_temp.move_gate(1,100)$$,'42501',null,'vehicle permission does not grant pedestrian access');
reset role;
insert into member_permission_overrides(home_id,user_id,permission,allowed,updated_by)
  values (pg_temp.x(201),pg_temp.x(2),'lock.unlock',true,pg_temp.x(1));
select ok(can_control_household_simulation_device(pg_temp.device('side-gate')), 'entry permission enables the gate');
set local role authenticated;
select throws_ok($$select pg_temp.move_gate(1,100,'tick')$$,'VH409',null,'driveway countdown cannot control the side gate');
select lives_ok($$select pg_temp.move_gate(1,100)$$,'authorized member opens the side gate');
reset role;
select pg_temp.login(1);
select create_model_simulation(pg_temp.x(201));
select ok((select state='{"on":true,"level":100}' and revision=2 from household_simulation_devices
  where device_id=pg_temp.device('side-gate')), 'setup retries preserve the open position and revision');
set local role authenticated;
select lives_ok($$select pg_temp.move_gate(2,0)$$,'owner closes the side gate');
reset role;
select ok((select state='{"on":false,"level":0}' and revision=3 from household_simulation_devices
  where device_id=pg_temp.device('side-gate')), 'the side gate has its own revision');
select ok((select state='{"on":true,"level":100}' and revision=13 from household_simulation_devices
  where device_id=pg_temp.device('entry-gate')), 'the driveway pose and revision are untouched');
select is((select count(*) from household_simulation_clocks where home_id=pg_temp.x(201)),0::bigint,
  'a pedestrian gate command never starts the driveway clock');

-- Custom removals and unprepared homes must survive a rollout or retry.
delete from devices where id=pg_temp.device('side-gate');
select create_model_simulation(pg_temp.x(201));
select ok(pg_temp.device('side-gate') is null,'setup retry preserves deliberate removal');
select create_model_simulation_v1(pg_temp.x(202));
delete from rooms where home_id=pg_temp.x(202) and model_room_id='grounds';
select create_model_simulation(pg_temp.x(202));
select is((select count(*) from devices where home_id=pg_temp.x(202) and model_device_id='side-gate'),0::bigint,
  'a missing grounds binding never falls back to a different room');
select append_model_pedestrian_gate(pg_temp.x(203));
select is((select count(*) from devices where home_id=pg_temp.x(203)),0::bigint,'an unprepared home stays empty');
select * from finish();
rollback;
