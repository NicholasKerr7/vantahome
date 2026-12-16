begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Exercise both a staged upgrade and new owner setup without retaining test accounts.
create function pg_temp.x(n integer) returns uuid language sql immutable as $$
  select ('ac330000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid
$$;
insert into auth.users(id,email,email_confirmed_at)
  select pg_temp.x(n),'plan-'||n||'@qa.invalid',now() from generate_series(1,2)n;
insert into homes(id,owner_id,name) select pg_temp.x(n),pg_temp.x(1),'Plan '||n from generate_series(3,5)n;
insert into home_members(home_id,user_id,role) select pg_temp.x(n),pg_temp.x(1),'owner' from generate_series(3,5)n;
insert into home_members(home_id,user_id,role) values(pg_temp.x(3),pg_temp.x(2),'guest');
select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.x(1),'role','authenticated')::text,true);

select create_model_simulation_v1(pg_temp.x(3));
select append_model_room_doors(pg_temp.x(3));
select append_model_bedroom_treatments(pg_temp.x(3));
select append_model_pedestrian_gate(pg_temp.x(3));
update rooms set name='Indigo' where home_id=pg_temp.x(3) and model_room_id='bath-1';
update devices set name='Private wardrobe' where home_id=pg_temp.x(3) and model_device_id='bedroom-1-closet-door';
delete from devices where home_id=pg_temp.x(3) and model_device_id='bath-4-door';
insert into room_members(room_id,user_id,role) select id,pg_temp.x(2),'guest' from rooms
  where home_id=pg_temp.x(3) and model_room_id='bedroom-1';
insert into household_simulation_homes(home_id) values(pg_temp.x(3));
insert into household_simulation_devices(device_id,home_id,model_device_id,state,revision)
  select id,home_id,model_device_id,'{"on":true,"level":37}',9 from devices
  where home_id=pg_temp.x(3) and model_device_id='bedroom-1-door';

select apply_model_plan_labels(pg_temp.x(3));
select apply_model_plan_labels(pg_temp.x(3));
select is((select r.name from rooms r join room_members m on m.room_id=r.id where m.user_id=pg_temp.x(2)),
  'Southeast suite','the original grant follows the same suite across retries');
select is((select name from rooms where home_id=pg_temp.x(3) and model_room_id='bath-1'),'Indigo','room nickname survives');
select is((select name from devices where home_id=pg_temp.x(3) and model_device_id='bedroom-1-closet-door'),
  'Private wardrobe','custom door name survives');
select is((select count(*) from devices where home_id=pg_temp.x(3)),135::bigint,'no deleted devices are restored');
select ok((select d.name='Southeast suite door' and s.state->>'level'='37' and s.revision=9
  from devices d join household_simulation_devices s on d.id=s.device_id where d.home_id=pg_temp.x(3)),
  'door label refresh preserves its identity, shared state and revision');
insert into rooms(home_id,model_room_id,name) values(pg_temp.x(5),'bedroom-1','Northwest suite');
select apply_model_plan_labels(pg_temp.x(5));
select is((select name from rooms where home_id=pg_temp.x(5)),'Northwest suite','unprepared home is untouched');
select ok(not has_function_privilege('authenticated','public.apply_model_plan_labels(uuid)','execute'),
  'clients cannot invoke the upgrade');

set local role authenticated;
select is(create_model_simulation(pg_temp.x(4))->>'status','created','owner creates the corrected plan');
reset role;
select is((select array_agg(name order by model_room_id) from rooms where home_id=pg_temp.x(4)
  and model_room_id ~ '^(bath|bedroom)-[1-4]$'),
  array['Southeast bathroom','Southwest bathroom','Northeast bathroom','Northwest bathroom',
        'Southeast suite','Southwest suite','Northeast suite','Northwest suite'],
  'all four bathrooms are paired with their new suite directions');
select is((select count(*) from devices d join rooms r on r.id=d.room_id where d.home_id=pg_temp.x(4)
  and r.model_room_id ~ '^(bath|bedroom)-[1-4]$' and d.kind='door' and d.name in (r.name||' door',r.name||' closet')),
  12::bigint,'all twelve interior doors use the new room labels');
select is((select name from devices where home_id=pg_temp.x(4) and model_device_id='grounds-solar-nw'),
  'Northwest solar streetlight','the fixed property retains its compass labels');
select * from finish();
rollback;
