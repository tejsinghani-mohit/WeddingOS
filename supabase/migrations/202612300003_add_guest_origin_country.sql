ALTER TABLE public.wedding_guests
  ADD COLUMN IF NOT EXISTS origin_country text;
