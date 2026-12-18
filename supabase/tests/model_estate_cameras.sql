begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Local fixtures keep test households, logins and sessions isolated.
create function pg_temp.x(n integer) returns uuid language sql immutable as $$
  select ('ac350000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid;
$$;
create function pg_temp.login(n integer) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.x(n),'role','authenticated',
    'session_id',pg_temp.x(100+n))::text,true);
$$;
-- Reproduce a home whose owner already prepared the Preview 138 catalog.
create function pg_temp.prepare_v4(target uuid) returns void language plpgsql as $$
begin
  perform create_model_simulation_v1(target);
  perform append_model_room_doors(target);
  perform append_model_bedroom_treatments(target);
  perform append_model_pedestrian_gate(target);
  perform apply_model_plan_labels(target);
end;
$$;

insert into auth.users(id,email,email_confirmed_at)
  select pg_temp.x(n),'estate-'||n||'@qa.invalid',now() from generate_series(1,3)n;
insert into auth.sessions(id,user_id,created_at) select pg_temp.x(100+n),pg_temp.x(n),now() from generate_series(1,3)n;
insert into homes(id,owner_id,name) select pg_temp.x(200+n),pg_temp.x(1),'Estate '||n from generate_series(1,4)n;
insert into home_members(home_id,user_id,role) select pg_temp.x(200+n),pg_temp.x(1),'owner' from generate_series(1,4)n;
insert into home_members(home_id,user_id,role) values
  (pg_temp.x(201),pg_temp.x(2),'member'),(pg_temp.x(201),pg_temp.x(3),'guest');
select pg_temp.login(1);
select pg_temp.prepare_v4(pg_temp.x(201));
insert into room_members(room_id,user_id,role)
  select id,pg_temp.x(3),'guest' from rooms where home_id=pg_temp.x(201) and model_room_id='grounds';
update devices set name='My driveway' where home_id=pg_temp.x(201) and model_device_id='drive-camera';
insert into household_simulation_homes(home_id) values (pg_temp.x(201));
insert into household_simulation_devices(device_id,home_id,model_device_id,state,revision)
  select id,home_id,model_device_id,'{"on":false,"level":60,"settings":{"nightVision":false}}',7
  from devices where home_id=pg_temp.x(201) and model_device_id='drive-camera';

select append_model_estate_cameras(pg_temp.x(201));
select append_model_estate_cameras(pg_temp.x(201));
select ok(not has_function_privilege('authenticated','public.append_model_estate_cameras(uuid)','execute'),
  'only the private migration and setup wrapper can upgrade cameras');
select ok((select catalog_version=5 and device_count=142 from model_simulation_setups where home_id=pg_temp.x(201)),
  'v4 advances once to the current authored catalog');
select is((select count(*) from devices d join rooms r on r.id=d.room_id and r.home_id=d.home_id
  where d.home_id=pg_temp.x(201) and d.kind='camera' and d.simulation_only and r.model_room_id='grounds'),
  9::bigint,'all nine simulated cameras are on the exterior grounds');
select is((select count(*) from household_simulation_devices where home_id=pg_temp.x(201)
  and model_device_id in ('south-wall-camera','veranda-camera','garden-camera','rear-camera','pavilion-camera','arrival-camera')
  and state='{"on":true,"level":60}' and revision=1),6::bigint,'new shared cameras start independently');
select is((select name from devices where home_id=pg_temp.x(201) and model_device_id='south-wall-camera'),
  'South wall camera','the south boundary has its own named camera');
select is((select count(*) from devices where home_id=pg_temp.x(201) and model_device_id='pedestrian-camera'),
  0::bigint,'the combined entry view needs no second camera at the gates');
select ok((select d.name='My driveway' and s.revision=7 and s.state='{"on":false,"level":60,"settings":{"nightVision":false}}'
  from devices d join household_simulation_devices s on s.device_id=d.id
  where d.home_id=pg_temp.x(201) and d.model_device_id='drive-camera'),'existing camera retains its name, state and revision');
select is((select count(*) from device_state s join devices d on d.id=s.device_id where d.home_id=pg_temp.x(201)),
  0::bigint,'no physical observations are created');
select ok((select bool_and(can_control_household_simulation_device(id)) from devices
  where home_id=pg_temp.x(201) and kind='camera'),'owner can manage cameras');
select pg_temp.login(2);
select ok((select bool_and(can_read_household_simulation_device(home_id,id,model_device_id)
  and not can_control_household_simulation_device(id)) from devices where home_id=pg_temp.x(201) and kind='camera'),
  'standard member camera access is view only');
select pg_temp.login(3);
set local role authenticated;
select is((select count(*) from devices where home_id=pg_temp.x(201) and kind='camera'),0::bigint,
  'assigning grounds alone does not grant camera visibility');
select is(jsonb_array_length(get_household_simulation(pg_temp.x(201))->'devices'),0,
  'the guest cannot see any camera state in the shared snapshot');
reset role;

-- Preserve deletions and existing bindings, never recreate missing grounds or start sync.
select pg_temp.login(1);
delete from devices where home_id=pg_temp.x(201) and model_device_id='rear-camera';
select create_model_simulation(pg_temp.x(201));
select is((select count(*) from devices where home_id=pg_temp.x(201) and kind='camera'),8::bigint,
  'retry preserves a deliberate removal');
select pg_temp.prepare_v4(pg_temp.x(202));
delete from rooms where home_id=pg_temp.x(202) and model_room_id='grounds';
select append_model_estate_cameras(pg_temp.x(202));
select is((select count(*) from devices where home_id=pg_temp.x(202) and metadata->>'catalogVersion'='5'),
  0::bigint,'a missing grounds binding never falls back to a different room');
select append_model_estate_cameras(pg_temp.x(203));
select is((select count(*) from devices where home_id=pg_temp.x(203)),0::bigint,'unprepared home stays empty');
select pg_temp.prepare_v4(pg_temp.x(204));
insert into devices(home_id,room_id,name,kind,model_device_id)
  select home_id,id,'Existing physical camera','camera','veranda-camera'
  from rooms where home_id=pg_temp.x(204) and model_room_id='grounds';
select append_model_estate_cameras(pg_temp.x(204));
select ok((select not simulation_only and name='Existing physical camera' from devices
  where home_id=pg_temp.x(204) and model_device_id='veranda-camera'),'an existing physical binding is preserved');
select is((select count(*) from household_simulation_devices where home_id=pg_temp.x(204)),
  0::bigint,'setup never starts sharing in a private simulation');
select * from finish();
rollback;
