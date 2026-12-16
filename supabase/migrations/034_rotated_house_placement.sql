-- Keep the v1 contract from 026 for saved devices, old clients and exact receipt retries.
-- Apply the new site envelope only to new or moved path lights. Existing rows stay intact.
create function public.guard_rotated_house_placement()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  bounds constant jsonb := $house_exclusion$[2.78,21.08,-18.52,-0.32]$house_exclusion$::jsonb;
  epsilon constant double precision := 0.000001;
  fixture jsonb;
  x double precision; z double precision; yaw double precision;
  width double precision; depth double precision;
  x_margin double precision; z_margin double precision;
begin
  if tg_op = 'UPDATE' and new.model_placement is not distinct from old.model_placement then
    return new;
  end if;
  -- devices_guard_simulation_placement runs first and validates the v1 payload and fixture.
  select t into strict fixture from jsonb_array_elements(public.simulation_device_template_catalog()) t
    where t->>'id' = new.model_placement->>'templateId';
  width := (fixture->'dimensions'->>0)::double precision;
  depth := (fixture->'dimensions'->>2)::double precision;
  x := (new.model_placement->'position'->>0)::double precision;
  z := (new.model_placement->'position'->>2)::double precision;
  yaw := (new.model_placement->>'rotationY')::double precision;
  x_margin := abs(cos(yaw))*width/2 + abs(sin(yaw))*depth/2 + 0.04;
  z_margin := abs(sin(yaw))*width/2 + abs(cos(yaw))*depth/2 + 0.04;
  if x > (bounds->>0)::double precision - x_margin + epsilon
    and x < (bounds->>1)::double precision + x_margin - epsilon
    and z > (bounds->>2)::double precision - z_margin + epsilon
    and z < (bounds->>3)::double precision + z_margin - epsilon then
    raise exception 'Move the light clear of the revised house before saving.' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_rotated_house_placement() from public, anon, authenticated;

create trigger devices_guard_simulation_revised_site before insert or update of model_placement on public.devices
for each row when (new.model_placement->>'templateId' = 'grounds-light')
execute function public.guard_rotated_house_placement();
