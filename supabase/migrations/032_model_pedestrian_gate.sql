-- The pedestrian gate is an exterior door, so the existing lock.unlock and
-- device.control checks apply. Only entry-gate owns a sliding gate clock.
alter table public.model_simulation_setups drop constraint model_simulation_setups_catalog_version_check;
alter table public.model_simulation_setups add constraint model_simulation_setups_catalog_version_check
  check (catalog_version in (1, 2, 3, 4));

-- Serialize with setup and add only to a prepared home with its original grounds binding.
create function public.append_model_pedestrian_gate(target_home_id uuid)
returns void language plpgsql security definer set search_path = '' set row_security = off as $$
declare
  gate constant jsonb := $pedestrian_gate$
    {"id":"side-gate","roomId":"grounds","name":"Pedestrian gate","kind":"door","defaultLevel":0}
  $pedestrian_gate$::jsonb;
begin
  perform 1 from public.homes where id = target_home_id for update;
  if not exists (select 1 from public.model_simulation_setups where home_id = target_home_id and catalog_version = 3)
    then return;
  end if;

  -- No physical observations, membership grants or changes to the vehicle gate.
  with added as (
    insert into public.devices(home_id, room_id, name, kind, model_device_id, simulation_only, metadata)
      select target_home_id, r.id, gate->>'name', gate->>'kind', gate->>'id', true,
        jsonb_build_object('source', 'authored-model-simulation', 'catalogVersion', 4)
      from public.rooms r
      where r.home_id = target_home_id and r.model_room_id = gate->>'roomId'
      on conflict do nothing
      returning id, home_id, model_device_id
  )
  insert into public.household_simulation_devices(device_id, home_id, model_device_id, state, revision)
    select a.id, a.home_id, a.model_device_id,
      jsonb_build_object('on', false, 'level', (gate->>'defaultLevel')::int), 1
    from added a join public.household_simulation_homes h on h.home_id = a.home_id;

  -- Receipts describe the release. A missing room or deleted device stays removed across retries.
  update public.model_simulation_setups set catalog_version = 4, device_count = device_count + 1
    where home_id = target_home_id;
end;
$$;
revoke all on function public.append_model_pedestrian_gate(uuid) from public, anon, authenticated, service_role;

-- Route newly prepared homes through the same additive upgrade as existing simulations.
create or replace function public.create_model_simulation(target_home_id uuid)
returns jsonb language plpgsql security definer set search_path = '' set row_security = off as $$
declare result jsonb; receipt public.model_simulation_setups%rowtype;
begin
  result := public.create_model_simulation_v1(target_home_id);
  perform public.append_model_room_doors(target_home_id);
  perform public.append_model_bedroom_treatments(target_home_id);
  perform public.append_model_pedestrian_gate(target_home_id);
  select * into strict receipt from public.model_simulation_setups where home_id = target_home_id;
  return result || jsonb_build_object('catalogVersion', receipt.catalog_version,
    'roomCount', receipt.room_count, 'deviceCount', receipt.device_count);
end;
$$;

-- Keep the reviewed sync guards intact and allow 136 authored plus 32 placed devices.
do $$declare signature text; definition text;
begin
  foreach signature in array array[
    'public.enable_household_simulation(uuid,uuid,jsonb)',
    'public.patch_household_simulation(uuid,uuid,uuid,text,jsonb)'
  ] loop
    definition := pg_get_functiondef(signature::regprocedure);
    if (length(definition)-length(replace(definition,'between 1 and 167','')))/length('between 1 and 167') <> 1 then
      raise exception 'Unexpected household simulation limit definition';
    end if;
    execute replace(definition,'between 1 and 167','between 1 and 168');
  end loop;
end$$;

-- Backfill only the prior simulation release. Empty and unprepared homes are untouched.
do $$declare target record;
begin
  for target in select home_id from public.model_simulation_setups where catalog_version = 3 order by home_id loop
    perform public.append_model_pedestrian_gate(target.home_id);
  end loop;
end$$;
