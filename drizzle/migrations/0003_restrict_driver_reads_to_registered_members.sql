drop policy "Signed-in people read drivers" on public.drivers;
create policy "Registered members read drivers" on public.drivers
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()))
  );

drop policy "Signed-in people view driver photos" on storage.objects;
create policy "Owners and registered members view driver photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'driver-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (
        exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()))
        and exists (
          select 1 from public.drivers d
          where d.photo_path = storage.objects.name or d.car_photo_path = storage.objects.name
        )
      )
    )
  );