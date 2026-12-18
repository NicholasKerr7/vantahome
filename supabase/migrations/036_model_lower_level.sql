-- Install six furnished walkout rooms on prepared simulation homes only.
-- Existing household, room and device identities stay in place, with no new grants.
alter table public.model_simulation_setups drop constraint model_simulation_setups_catalog_version_check;
alter table public.model_simulation_setups add constraint model_simulation_setups_catalog_version_check
  check (catalog_version in (1, 2, 3, 4, 5, 6));

-- Placement uses the same floor-local metres as the cutaway. Retain the reviewed
-- 025 envelopes verbatim, including historic positions used by saved fixtures.
-- The earlier local v6 preview already saved the v1 placement function.
do $$
begin
  if to_regprocedure('public.simulation_device_room_catalog_v1()') is null then
    alter function public.simulation_device_room_catalog() rename to simulation_device_room_catalog_v1;
  end if;
  if to_regprocedure('public.household_simulation_schema_v5()') is null then
    alter function public.household_simulation_schema() rename to household_simulation_schema_v5;
  end if;
end$$;

-- Only the on/off flag changes the film. Accept its optional last action,
-- without inheriting the settings or schedules of adjacent curtains and doors.
create or replace function public.household_simulation_schema()
returns jsonb language sql immutable set search_path = '' as $$
  select public.household_simulation_schema_v5() || $schema$ {
    "privacy-glass":{"lastAction":[{"type":"enum","values":["privacy-glass-frost","privacy-glass-clear"]}]}
  } $schema$::jsonb;
$$;
revoke all on function public.household_simulation_schema_v5(), public.household_simulation_schema()
  from public, anon, authenticated, service_role;

create or replace function public.model_lower_level_rooms()
returns jsonb language sql immutable set search_path = '' as $$
  select $lower_rooms$[
    {"id":"lower-lounge","name":"Garden lounge","bounds":[0.07,4.16,-9.61,-4.83],"outdoor":false,"ceiling":2.7},
    {"id":"lower-kitchen","name":"Garden kitchen","bounds":[0.07,1.76,-16.07,-9.61],"outdoor":false,"ceiling":2.7},
    {"id":"lower-bedroom","name":"Garden bedroom","bounds":[0.07,2.1,-4.68,-0.12],"outdoor":false,"ceiling":2.7},
    {"id":"lower-ensuite","name":"Garden en suite","bounds":[2.25,4.16,-2.45,-0.12],"outdoor":false,"ceiling":2.7},
    {"id":"lower-guest","name":"Garden guest room","bounds":[1.91,4.16,-13.93,-9.76],"outdoor":false,"ceiling":2.7},
    {"id":"lower-bath","name":"Garden guest bath","bounds":[1.91,4.16,-16.07,-14.08],"outdoor":false,"ceiling":2.7}
  ]$lower_rooms$::jsonb;
$$;
create or replace function public.simulation_device_room_catalog()
returns jsonb language sql immutable set search_path = '' as $$
  select public.simulation_device_room_catalog_v1() || public.model_lower_level_rooms();
$$;

-- Separate the six new openings from the v2 installer. Only the four internal
-- pocket doors have ordinary device permissions, even in a shared simulation.
create or replace function public.model_lower_level_devices()
returns jsonb language sql immutable set search_path = '' as $$
  select $lower_devices$[
    {"id":"lower-lounge-light","roomId":"lower-lounge","name":"Ceiling light","kind":"light","defaultOn":true,"defaultLevel":65},
    {"id":"lower-lounge-tv","roomId":"lower-lounge","name":"Television","kind":"tv","defaultOn":false,"defaultLevel":35},
    {"id":"lower-lounge-speaker","roomId":"lower-lounge","name":"Soundbar","kind":"speaker","defaultOn":false,"defaultLevel":40},
    {"id":"lower-lounge-ac","roomId":"lower-lounge","name":"Air conditioning","kind":"ac","defaultOn":false,"defaultLevel":40},
    {"id":"lower-lounge-smoke","roomId":"lower-lounge","name":"Smoke & CO sensor","kind":"smoke","defaultOn":true,"defaultLevel":100},
    {"id":"lower-lounge-door","roomId":"lower-lounge","name":"Garden terrace door","kind":"door","defaultOn":false,"defaultLevel":0,"security":"exterior"},
    {"id":"lower-lounge-glass","roomId":"lower-lounge","name":"Privacy glass","kind":"privacy-glass","defaultOn":true,"defaultLevel":100},
    {"id":"lower-kitchen-light","roomId":"lower-kitchen","name":"Ceiling light","kind":"light","defaultOn":false,"defaultLevel":80},
    {"id":"lower-kitchen-stove","roomId":"lower-kitchen","name":"Induction hob","kind":"stove","defaultOn":false,"defaultLevel":35},
    {"id":"lower-kitchen-fridge","roomId":"lower-kitchen","name":"Refrigerator","kind":"fridge","defaultOn":true,"defaultLevel":45},
    {"id":"lower-kitchen-washer","roomId":"lower-kitchen","name":"Washing machine","kind":"washer","defaultOn":false,"defaultLevel":25},
    {"id":"lower-kitchen-smoke","roomId":"lower-kitchen","name":"Smoke & CO sensor","kind":"smoke","defaultOn":true,"defaultLevel":100},
    {"id":"lower-kitchen-window","roomId":"lower-kitchen","name":"Garden kitchen window","kind":"window","defaultOn":false,"defaultLevel":0},
    {"id":"lower-kitchen-door","roomId":"lower-kitchen","name":"Garden entrance door","kind":"door","defaultOn":false,"defaultLevel":0,"security":"exterior"},
    {"id":"lower-bedroom-light","roomId":"lower-bedroom","name":"Ceiling light","kind":"light","defaultOn":false,"defaultLevel":65},
    {"id":"lower-bedroom-bedside","roomId":"lower-bedroom","name":"Bedside lamp","kind":"light","defaultOn":false,"defaultLevel":38},
    {"id":"lower-bedroom-ac","roomId":"lower-bedroom","name":"Air conditioning","kind":"ac","defaultOn":false,"defaultLevel":40},
    {"id":"lower-bedroom-smoke","roomId":"lower-bedroom","name":"Smoke & CO sensor","kind":"smoke","defaultOn":true,"defaultLevel":100},
    {"id":"lower-bedroom-curtains","roomId":"lower-bedroom","name":"Smart curtains","kind":"blinds","defaultOn":true,"defaultLevel":100},
    {"id":"lower-bedroom-glass","roomId":"lower-bedroom","name":"Privacy glass","kind":"privacy-glass","defaultOn":true,"defaultLevel":100},
    {"id":"lower-bedroom-door","roomId":"lower-bedroom","name":"Garden bedroom door","kind":"door","defaultOn":false,"defaultLevel":0,"security":"interior"},
    {"id":"lower-guest-light","roomId":"lower-guest","name":"Ceiling light","kind":"light","defaultOn":false,"defaultLevel":80},
    {"id":"lower-guest-bedside","roomId":"lower-guest","name":"Bedside lamp","kind":"light","defaultOn":false,"defaultLevel":38},
    {"id":"lower-guest-ac","roomId":"lower-guest","name":"Air conditioning","kind":"ac","defaultOn":false,"defaultLevel":40},
    {"id":"lower-guest-smoke","roomId":"lower-guest","name":"Smoke & CO sensor","kind":"smoke","defaultOn":true,"defaultLevel":100},
    {"id":"lower-guest-door","roomId":"lower-guest","name":"Garden guest door","kind":"door","defaultOn":false,"defaultLevel":0,"security":"interior"},
    {"id":"lower-ensuite-light","roomId":"lower-ensuite","name":"Bathroom ceiling light","kind":"light","defaultOn":false,"defaultLevel":70},
    {"id":"lower-ensuite-fan","roomId":"lower-ensuite","name":"Ventilation fan","kind":"fan","defaultOn":false,"defaultLevel":45},
    {"id":"lower-ensuite-door","roomId":"lower-ensuite","name":"Garden en suite door","kind":"door","defaultOn":false,"defaultLevel":0,"security":"interior"},
    {"id":"lower-bath-light","roomId":"lower-bath","name":"Bathroom ceiling light","kind":"light","defaultOn":false,"defaultLevel":70},
    {"id":"lower-bath-fan","roomId":"lower-bath","name":"Ventilation fan","kind":"fan","defaultOn":false,"defaultLevel":45},
    {"id":"lower-bath-door","roomId":"lower-bath","name":"Garden guest bath door","kind":"door","defaultOn":false,"defaultLevel":0,"security":"interior"}
  ]$lower_devices$::jsonb;
$$;
revoke all on function public.simulation_device_room_catalog(), public.model_lower_level_rooms(),
  public.model_lower_level_devices() from public, anon, authenticated, service_role;

-- Serialize with owner setup. A pre-bound room keeps its own devices and
-- permissions. Never attach fixtures to it or overwrite an existing binding.
create or replace function public.append_model_lower_level(target_home_id uuid)
returns void language plpgsql security definer set search_path = '' set row_security = off as $$
declare
  rooms_catalog jsonb := public.model_lower_level_rooms();
  devices_catalog jsonb := public.model_lower_level_devices();
  receipt public.model_simulation_setups%rowtype;
begin
  perform 1 from public.homes where id = target_home_id for update;
  select * into receipt from public.model_simulation_setups where home_id = target_home_id;
  if not found then return; end if;

  -- An early local v6 installation is missing only the films. Do not recreate a
  -- deleted fixture or take over a room that was already bound before setup.
  if receipt.catalog_version = 6 and receipt.device_count = 172 then
    rooms_catalog := '[]';
    select jsonb_agg(c) into devices_catalog from jsonb_array_elements(devices_catalog) c
      where c->>'kind' = 'privacy-glass';
  elsif receipt.catalog_version <> 5 then
    return;
  end if;

  with new_rooms as (
    insert into public.rooms(home_id, name, model_room_id)
      select target_home_id, r->>'name', r->>'id' from jsonb_array_elements(rooms_catalog) r
      on conflict do nothing
      returning id, home_id, model_room_id
  ), eligible_rooms as (
    select * from new_rooms
    union all
    select r.id, r.home_id, r.model_room_id from public.rooms r
    where receipt.catalog_version = 6 and r.home_id = target_home_id and exists (
      select 1 from public.devices d
      join jsonb_array_elements(public.model_lower_level_devices()) c on c->>'id' = d.model_device_id
      where d.home_id = r.home_id and d.room_id = r.id and d.simulation_only
        and d.metadata @> '{"source":"authored-model-simulation","catalogVersion":6}'::jsonb
        and c->>'roomId' = r.model_room_id and c->>'kind' = d.kind and d.kind <> 'privacy-glass'
    )
  ), added as (
    insert into public.devices(home_id, room_id, name, kind, model_device_id, simulation_only, metadata)
      select r.home_id, r.id, c->>'name', c->>'kind', c->>'id', true,
        jsonb_build_object('source', 'authored-model-simulation', 'catalogVersion', 6)
      from eligible_rooms r join jsonb_array_elements(devices_catalog) c on c->>'roomId' = r.model_room_id
      on conflict do nothing
      returning id, home_id, model_device_id
  )
  insert into public.household_simulation_devices(device_id, home_id, model_device_id, state, revision)
    select a.id, a.home_id, a.model_device_id,
      jsonb_build_object('on', c->'defaultOn', 'level', c->'defaultLevel'), 1
    from added a join public.household_simulation_homes h on h.home_id = a.home_id
    join jsonb_array_elements(devices_catalog) c on c->>'id' = a.model_device_id;

  -- Receipts describe the shipped catalog, regardless of subsequent removals.
  update public.model_simulation_setups set catalog_version = 6,
    room_count = room_count + jsonb_array_length(rooms_catalog),
    device_count = device_count + jsonb_array_length(devices_catalog)
    where home_id = target_home_id;
end;
$$;
revoke all on function public.append_model_lower_level(uuid) from public, anon, authenticated, service_role;

-- Preserve the verified-owner check and the existing setup chain.
create or replace function public.create_model_simulation(target_home_id uuid)
returns jsonb language plpgsql security definer set search_path = '' set row_security = off as $$
declare result jsonb; receipt public.model_simulation_setups%rowtype;
begin
  result := public.create_model_simulation_v1(target_home_id);
  perform public.append_model_room_doors(target_home_id);
  perform public.append_model_bedroom_treatments(target_home_id);
  perform public.append_model_pedestrian_gate(target_home_id);
  if result->>'status' = 'created' then perform public.apply_model_plan_labels(target_home_id); end if;
  perform public.append_model_estate_cameras(target_home_id);
  perform public.append_model_lower_level(target_home_id);
  select * into strict receipt from public.model_simulation_setups where home_id = target_home_id;
  return result || jsonb_build_object('catalogVersion', receipt.catalog_version,
    'roomCount', receipt.room_count, 'deviceCount', receipt.device_count);
end;
$$;

-- Keep 030's canonical room check. A renamed, moved or unknown entrance
-- cannot acquire the permission of a pocket door from its display name.
create or replace function public.can_control_household_simulation_device(target_device_id uuid)
returns boolean language sql volatile security definer set search_path = '' set row_security = off as $$
  select exists(select 1 from public.devices d where d.id = target_device_id
    and public.can_read_household_simulation_device(d.home_id, d.id, d.model_device_id)
    and public.can_perform_device_action(d.id, case
      when d.kind in ('gas-meter','gas-leak') then 'safety.control'
      when d.kind = 'door' and d.simulation_only and exists (
        select 1 from jsonb_array_elements(public.model_room_door_catalog() || public.model_lower_level_devices()) c
        join public.rooms r on r.id = d.room_id and r.home_id = d.home_id and r.model_room_id = c->>'roomId'
        where c->>'id' = d.model_device_id and c->>'security' = 'interior'
      ) then 'device.control'
      else public.permission_for_device_command(d.kind, 'toggle', '{}'::jsonb) end)
    and (d.kind not in ('door','gate','garage') or public.can_perform_device_action(d.id, 'device.control')));
$$;

-- Retain 32 user placements on top of 174 authored devices, without changing
-- the existing byte, revision, privacy or intent checks in the sync protocol.
do $$declare signature text; definition text; prior_limit text;
begin
  foreach signature in array array[
    'public.enable_household_simulation(uuid,uuid,jsonb)',
    'public.patch_household_simulation(uuid,uuid,uuid,text,jsonb)'
  ] loop
    definition := pg_get_functiondef(signature::regprocedure);
    -- Accept the v5 limit, the early v6 preview or a repeat of this migration.
    prior_limit := substring(definition from 'between 1 and (?:174|204|206)\M');
    if prior_limit is null or length(definition)-length(replace(definition,prior_limit,'')) <> length(prior_limit) then
      raise exception 'Unexpected household simulation limit definition';
    end if;
    execute replace(definition,prior_limit,'between 1 and 206');
  end loop;
end$$;

-- Do not prepare empty homes or change unrelated, real-device registries.
do $$declare target record;
begin
  for target in select home_id from public.model_simulation_setups
    where catalog_version = 5 or (catalog_version = 6 and device_count = 172) order by home_id loop
    perform public.append_model_lower_level(target.home_id);
  end loop;
end$$;
