-- Add exterior simulation cameras only to prepared grounds. Version 4 devices,
-- household permissions, real cameras and their observations remain untouched.
alter table public.model_simulation_setups drop constraint model_simulation_setups_catalog_version_check;
alter table public.model_simulation_setups add constraint model_simulation_setups_catalog_version_check
  check (catalog_version in (1, 2, 3, 4, 5));

-- Lock in the same order as owner setup and only install once, even across retries.
create function public.append_model_estate_cameras(target_home_id uuid)
returns void language plpgsql security definer set search_path = '' set row_security = off as $$
declare
  cameras constant jsonb := $estate_cameras$[
    {"id":"pedestrian-camera","roomId":"grounds","name":"Pedestrian gate camera","kind":"camera","defaultOn":true,"defaultLevel":60},
    {"id":"veranda-camera","roomId":"grounds","name":"Front door camera","kind":"camera","defaultOn":true,"defaultLevel":60},
    {"id":"garden-camera","roomId":"grounds","name":"Garden camera","kind":"camera","defaultOn":true,"defaultLevel":60},
    {"id":"rear-camera","roomId":"grounds","name":"Rear lawn camera","kind":"camera","defaultOn":true,"defaultLevel":60},
    {"id":"pavilion-camera","roomId":"grounds","name":"Pavilion approach camera","kind":"camera","defaultOn":true,"defaultLevel":60},
    {"id":"arrival-camera","roomId":"grounds","name":"Front walk camera","kind":"camera","defaultOn":true,"defaultLevel":60}
  ]$estate_cameras$::jsonb;
begin
  perform 1 from public.homes where id = target_home_id for update;
  if not exists (select 1 from public.model_simulation_setups where home_id = target_home_id and catalog_version = 4)
    then return;
  end if;

  -- Only newly inserted simulation devices get an initial shared revision. An
  -- existing binding (even a physical one) cannot be replaced or reclassified.
  with added as (
    insert into public.devices(home_id, room_id, name, kind, model_device_id, simulation_only, metadata)
      select target_home_id, r.id, c->>'name', c->>'kind', c->>'id', true,
        jsonb_build_object('source', 'authored-model-simulation', 'catalogVersion', 5)
      from public.rooms r join jsonb_array_elements(cameras) c on r.model_room_id = c->>'roomId'
      where r.home_id = target_home_id
      on conflict do nothing
      returning id, home_id, model_device_id
  )
  insert into public.household_simulation_devices(device_id, home_id, model_device_id, state, revision)
    select a.id, a.home_id, a.model_device_id,
      jsonb_build_object('on', c->'defaultOn', 'level', c->'defaultLevel'), 1
    from added a join public.household_simulation_homes h on h.home_id = a.home_id
    join jsonb_array_elements(cameras) c on a.model_device_id = c->>'id';

  -- Receipts count authored fixtures, independent of a household's deliberate removals.
  update public.model_simulation_setups set catalog_version = 5, device_count = device_count + jsonb_array_length(cameras)
    where home_id = target_home_id;
end;
$$;
revoke all on function public.append_model_estate_cameras(uuid) from public, anon, authenticated, service_role;

-- Keep the original verified-owner check and apply rotated labels only on first setup.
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
  select * into strict receipt from public.model_simulation_setups where home_id = target_home_id;
  return result || jsonb_build_object('catalogVersion', receipt.catalog_version,
    'roomCount', receipt.room_count, 'deviceCount', receipt.device_count);
end;
$$;

-- Preserve the reviewed sync guards while allowing 142 authored and 32 placed fixtures.
do $$declare signature text; definition text;
begin
  foreach signature in array array[
    'public.enable_household_simulation(uuid,uuid,jsonb)',
    'public.patch_household_simulation(uuid,uuid,uuid,text,jsonb)'
  ] loop
    definition := pg_get_functiondef(signature::regprocedure);
    if (length(definition)-length(replace(definition,'between 1 and 168','')))/length('between 1 and 168') <> 1 then
      raise exception 'Unexpected household simulation limit definition';
    end if;
    execute replace(definition,'between 1 and 168','between 1 and 174');
  end loop;
end$$;

-- Empty homes and other registries do not participate in the authored model rollout.
do $$declare target record;
begin
  for target in select home_id from public.model_simulation_setups where catalog_version = 4 order by home_id loop
    perform public.append_model_estate_cameras(target.home_id);
  end loop;
end$$;
