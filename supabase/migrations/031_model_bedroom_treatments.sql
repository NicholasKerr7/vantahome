-- Add measured bedroom openings once, preserving prior settings, removals and grants.
alter table public.model_simulation_setups drop constraint model_simulation_setups_catalog_version_check;
alter table public.model_simulation_setups add constraint model_simulation_setups_catalog_version_check
  check (catalog_version in (1,2,3));

-- Only existing model rooms qualify. No physical observations or commands are created.
create function public.append_model_bedroom_treatments(target_home_id uuid)
returns void language plpgsql security definer set search_path = '' set row_security = off as $$
declare
  catalog constant jsonb := $treatments$[
    {"id":"master-window","roomId":"master","name":"Left window","kind":"window","defaultLevel":0},
    {"id":"master-window-2","roomId":"master","name":"Right window","kind":"window","defaultLevel":0},
    {"id":"master-curtains","roomId":"master","name":"Smart curtains","kind":"blinds","defaultLevel":100},
    {"id":"bedroom-1-window","roomId":"bedroom-1","name":"Main window","kind":"window","defaultLevel":0},
    {"id":"bedroom-1-window-2","roomId":"bedroom-1","name":"Side window","kind":"window","defaultLevel":0},
    {"id":"bedroom-1-curtains","roomId":"bedroom-1","name":"Smart curtains","kind":"blinds","defaultLevel":100},
    {"id":"bedroom-2-window","roomId":"bedroom-2","name":"Bedroom window","kind":"window","defaultLevel":0},
    {"id":"bedroom-2-curtains","roomId":"bedroom-2","name":"Smart curtains","kind":"blinds","defaultLevel":100},
    {"id":"bedroom-3-window","roomId":"bedroom-3","name":"Main window","kind":"window","defaultLevel":0},
    {"id":"bedroom-3-window-2","roomId":"bedroom-3","name":"Side window","kind":"window","defaultLevel":0},
    {"id":"bedroom-3-curtains","roomId":"bedroom-3","name":"Smart curtains","kind":"blinds","defaultLevel":100},
    {"id":"bedroom-4-window","roomId":"bedroom-4","name":"Bedroom window","kind":"window","defaultLevel":0},
    {"id":"bedroom-4-curtains","roomId":"bedroom-4","name":"Smart curtains","kind":"blinds","defaultLevel":100},
    {"id":"bedroom-5-window","roomId":"bedroom-5","name":"Main window","kind":"window","defaultLevel":0},
    {"id":"bedroom-5-window-2","roomId":"bedroom-5","name":"Side window","kind":"window","defaultLevel":0},
    {"id":"bedroom-5-curtains","roomId":"bedroom-5","name":"Smart curtains","kind":"blinds","defaultLevel":100}
  ]$treatments$::jsonb;
begin
  perform 1 from public.homes where id = target_home_id for update;
  if not exists (select 1 from public.model_simulation_setups where home_id = target_home_id and catalog_version = 2)
    then return;
  end if;

  with additions as (
    insert into public.devices(home_id, room_id, name, kind, model_device_id, simulation_only, metadata)
      select target_home_id, r.id, c->>'name', c->>'kind', c->>'id', true,
        jsonb_build_object('source','authored-model-simulation','catalogVersion',3)
      from jsonb_array_elements(catalog) c
      join public.rooms r on r.home_id = target_home_id and r.model_room_id = c->>'roomId'
      on conflict do nothing
      returning id, home_id, model_device_id
  )
  insert into public.household_simulation_devices(device_id, home_id, model_device_id, state, revision)
    select a.id, a.home_id, a.model_device_id,
      jsonb_build_object('on', (c->>'defaultLevel')::int > 0, 'level', (c->>'defaultLevel')::int), 1
    from additions a
    join public.household_simulation_homes h on h.home_id = a.home_id
    join jsonb_array_elements(catalog) c on c->>'id' = a.model_device_id;

  -- This is the size of the authored release, independent of personal additions/deletions.
  update public.model_simulation_setups set catalog_version = 3,
    device_count = device_count + jsonb_array_length(catalog) where home_id = target_home_id;
end;
$$;
revoke all on function public.append_model_bedroom_treatments(uuid) from public, anon, authenticated;

-- Retain the original owner, empty-home and idempotent retry checks.
create or replace function public.create_model_simulation(target_home_id uuid)
returns jsonb language plpgsql security definer set search_path = '' set row_security = off as $$
declare result jsonb; receipt public.model_simulation_setups%rowtype;
begin
  result := public.create_model_simulation_v1(target_home_id);
  perform public.append_model_room_doors(target_home_id);
  perform public.append_model_bedroom_treatments(target_home_id);
  select * into strict receipt from public.model_simulation_setups where home_id = target_home_id;
  return result || jsonb_build_object('catalogVersion',receipt.catalog_version,'roomCount',receipt.room_count,'deviceCount',receipt.device_count);
end;
$$;

-- Preserve the permission and revision checks from 029 and 030. Allow 135 authored + 32 placed.
do $$declare signature text; definition text;
begin
  foreach signature in array array[
    'public.enable_household_simulation(uuid,uuid,jsonb)',
    'public.patch_household_simulation(uuid,uuid,uuid,text,jsonb)'
  ] loop
    definition := pg_get_functiondef(signature::regprocedure);
    if (length(definition)-length(replace(definition,'between 1 and 151','')))/length('between 1 and 151') <> 1 then
      raise exception 'Unexpected household simulation limit definition';
    end if;
    execute replace(definition,'between 1 and 151','between 1 and 167');
  end loop;
end$$;

-- Upgrade prepared simulations only. A retry never restores a deleted fixture.
do $$declare target record;
begin
  for target in select home_id from public.model_simulation_setups where catalog_version = 2 order by home_id loop
    perform public.append_model_bedroom_treatments(target.home_id);
  end loop;
end$$;
