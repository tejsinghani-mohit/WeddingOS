ALTER TABLE public.wedding_guests
  ADD COLUMN IF NOT EXISTS origin_location text;
