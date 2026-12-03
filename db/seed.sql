
-- ============================================================
-- HYPREP Project 6 - Demo data
-- Safe package seeding: skips destinations already present.
-- ============================================================

INSERT INTO packages
(destination, description, price_per_person, duration_days, image_url, is_active)
SELECT
  'Cape Town, South Africa',
  'Table Mountain, V&A Waterfront and the Cape Winelands on a relaxed 7 day city-and-coast escape.',
  850000, 7, '/img/cape-town.svg', TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM packages WHERE destination = 'Cape Town, South Africa'
);

INSERT INTO packages
(destination, description, price_per_person, duration_days, image_url, is_active)
SELECT
  'Zanzibar, Tanzania',
  'Turquoise water, spice farms and Stone Town. Beach resort stay with daily breakfast.',
  620000, 5, '/img/zanzibar.svg', TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM packages WHERE destination = 'Zanzibar, Tanzania'
);

INSERT INTO packages
(destination, description, price_per_person, duration_days, image_url, is_active)
SELECT
  'Dubai, UAE',
  'Desert safari, Burj Khalifa and a full day at the malls. Flights and hotel included.',
  1250000, 6, '/img/dubai.svg', TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM packages WHERE destination = 'Dubai, UAE'
);

INSERT INTO packages
(destination, description, price_per_person, duration_days, image_url, is_active)
SELECT
  'Accra, Ghana',
  'A short West African getaway: Labadi Beach, Jamestown and the Makola market tour.',
  340000, 4, '/img/accra.svg', TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM packages WHERE destination = 'Accra, Ghana'
);

INSERT INTO packages
(destination, description, price_per_person, duration_days, image_url, is_active)
SELECT
  'Nairobi & Maasai Mara, Kenya',
  'City stay plus a 3 day safari in the Maasai Mara with game drives and full board.',
  1480000, 8, '/img/nairobi.svg', TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM packages WHERE destination = 'Nairobi & Maasai Mara, Kenya'
);

INSERT INTO packages
(destination, description, price_per_person, duration_days, image_url, is_active)
SELECT
  'Kigali, Rwanda',
  'Clean, calm and green. City tour, genocide memorial and a day trip to Lake Kivu.',
  480000, 5, '/img/kigali.svg', TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM packages WHERE destination = 'Kigali, Rwanda'
);
