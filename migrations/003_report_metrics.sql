ALTER TABLE shipments
  ADD COLUMN parcel_count integer GENERATED ALWAYS AS (jsonb_array_length(pricing->'items')) STORED,
  ADD COLUMN actual_kg numeric GENERATED ALWAYS AS ((pricing->>'actual')::numeric) STORED,
  ADD COLUMN chargeable_kg bigint GENERATED ALWAYS AS ((pricing->>'chargeable')::bigint) STORED,
  ADD COLUMN base_freight bigint GENERATED ALWAYS AS ((pricing->>'base')::bigint) STORED;
