-- ============================================================
--  HYPREP Project 6 - Demo data
--  Users are created by db/setup.js (passwords must be hashed in JS).
--  This file only seeds the travel packages.
-- ============================================================

INSERT INTO packages (destination, description, price_per_person, duration_days, image_url, is_active) VALUES
('Cape Town, South Africa',
 'Table Mountain, V&A Waterfront and the Cape Winelands on a relaxed 7 day city-and-coast escape.',
 850000, 7, '/img/cape-town.svg', TRUE),

('Zanzibar, Tanzania',
 'Turquoise water, spice farms and Stone Town. Beach resort stay with daily breakfast.',
 620000, 5, '/img/zanzibar.svg', TRUE),

('Dubai, UAE',
 'Desert safari, Burj Khalifa and a full day at the malls. Flights and hotel included.',
 1250000, 6, '/img/dubai.svg', TRUE),

('Accra, Ghana',
 'A short West African getaway: Labadi Beach, Jamestown and the Makola market tour.',
 340000, 4, '/img/accra.svg', TRUE),

('Nairobi & Maasai Mara, Kenya',
 'City stay plus a 3 day safari in the Maasai Mara with game drives and full board.',
 1480000, 8, '/img/nairobi.svg', TRUE),

('Kigali, Rwanda',
 'Clean, calm and green. City tour, genocide memorial and a day trip to Lake Kivu.',
 480000, 5, '/img/kigali.svg', TRUE);
