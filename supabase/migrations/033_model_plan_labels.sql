-- A 180° placement changes the display labels of four suites and their bathrooms.
-- Stable bindings, grants, simulation state and catalog counts remain unchanged.
create function public.apply_model_plan_labels(target_home_id uuid)
returns void language plpgsql set search_path = '' as $$
declare
  labels constant jsonb := $plan_labels$[
    {"id":"bedroom-1","before":"Northwest suite","name":"Southeast suite"},
    {"id":"bedroom-2","before":"Northeast suite","name":"Southwest suite"},
    {"id":"bedroom-3","before":"Southwest suite","name":"Northeast suite"},
    {"id":"bedroom-4","before":"Southeast suite","name":"Northwest suite"},
    {"id":"bath-1","before":"Northwest bathroom","name":"Southeast bathroom"},
    {"id":"bath-2","before":"Northeast bathroom","name":"Southwest bathroom"},
    {"id":"bath-3","before":"Southwest bathroom","name":"Northeast bathroom"},
    {"id":"bath-4","before":"Southeast bathroom","name":"Northwest bathroom"}
  ]$plan_labels$::jsonb;
begin
  -- Only prepared simulations qualify. Never infer a binding from a name.
  if not exists (select 1 from public.model_simulation_setups where home_id = target_home_id) then return; end if;
  update public.rooms r set name = label->>'name'
    from jsonb_array_elements(labels) label
    where r.home_id = target_home_id and r.model_room_id = label->>'id' and r.name = label->>'before';

  -- Limit the rewrite to the original authored doors with their exact shipped names.
  update public.devices d set name = (label->>'name') || fixture.suffix
    from public.rooms r
    join jsonb_array_elements(labels) label on r.model_room_id = label->>'id'
    cross join (values ('-door',' door'), ('-closet-door',' closet')) as fixture(id_suffix, suffix)
    where r.home_id = target_home_id and d.room_id = r.id and d.home_id = r.home_id
      and d.simulation_only and d.kind = 'door' and d.metadata->>'source' = 'authored-model-simulation'
      and d.model_device_id = r.model_room_id || fixture.id_suffix
      and d.name = (label->>'before') || fixture.suffix;
end;
$$;
revoke all on function public.apply_model_plan_labels(uuid) from public, anon, authenticated, service_role;

-- Keep owner setup and retries intact. The earlier immutable seed catalogs retain
-- their source-plan labels. Apply the revised names once when a new home is created.
create or replace function public.create_model_simulation(target_home_id uuid)
returns jsonb language plpgsql security definer set search_path = '' set row_security = off as $$
declare result jsonb; receipt public.model_simulation_setups%rowtype;
begin
  result := public.create_model_simulation_v1(target_home_id);
  perform public.append_model_room_doors(target_home_id);
  perform public.append_model_bedroom_treatments(target_home_id);
  perform public.append_model_pedestrian_gate(target_home_id);
  if result->>'status' = 'created' then perform public.apply_model_plan_labels(target_home_id); end if;
  select * into strict receipt from public.model_simulation_setups where home_id = target_home_id;
  return result || jsonb_build_object('catalogVersion', receipt.catalog_version,
    'roomCount', receipt.room_count, 'deviceCount', receipt.device_count);
end;
$$;

-- Prior installations receive the same exact-name correction, without recreating deleted records.
do $$declare target record;
begin
  for target in select home_id from public.model_simulation_setups order by home_id loop
    perform public.apply_model_plan_labels(target.home_id);
  end loop;
end$$;
