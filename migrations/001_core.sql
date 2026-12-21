CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE TABLE users(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), username text UNIQUE NOT NULL CHECK(username=lower(username)),
 name text NOT NULL, password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('owner','staff')), active boolean NOT NULL DEFAULT true
);
CREATE TABLE sessions(token text PRIMARY KEY,user_id uuid NOT NULL REFERENCES users, expires timestamptz NOT NULL);
CREATE INDEX ON sessions(expires);
CREATE TABLE login_limits(username text PRIMARY KEY,attempts int NOT NULL,started timestamptz NOT NULL);
CREATE TABLE customers(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,phone text NOT NULL,address text NOT NULL,
 notes text NOT NULL DEFAULT '',updated timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customer_lookup ON customers USING gin ((lower(name||' '||phone)) gin_trgm_ops);
CREATE TABLE addresses(customer_id uuid REFERENCES customers,address text,PRIMARY KEY(customer_id,address));
CREATE TABLE tariffs(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),destination text NOT NULL,method text NOT NULL CHECK(method IN ('air','sea')),
 rate bigint NOT NULL CHECK(rate>0),minimum bigint NOT NULL CHECK(minimum>=0),
 threshold integer NOT NULL CHECK(threshold>=0),divisor integer NOT NULL CHECK(divisor>0),
 active boolean NOT NULL DEFAULT true,created timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX current_tariff ON tariffs(lower(destination),method) WHERE active;
INSERT INTO tariffs(destination,method,rate,minimum,threshold,divisor)
VALUES ('Banjarmasin','air',30000,40000,0,5000),('Banjarmasin','sea',2000,50000,25,4000);
CREATE TABLE shipments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_date date NOT NULL,created timestamptz NOT NULL DEFAULT clock_timestamp(),
 staff_id uuid NOT NULL REFERENCES users,staff text NOT NULL,
 sender_id uuid NOT NULL REFERENCES customers,recipient_id uuid NOT NULL REFERENCES customers,
 sender jsonb NOT NULL,recipient jsonb NOT NULL,tariff_id uuid NOT NULL REFERENCES tariffs,
 pricing jsonb NOT NULL,
 total bigint GENERATED ALWAYS AS ((pricing->>'total')::bigint) STORED NOT NULL,
 packing bigint NOT NULL CHECK(packing>=0),pickup bigint NOT NULL CHECK(pickup>=0),
 insurance bigint NOT NULL CHECK(insurance>=0),forwarding bigint NOT NULL CHECK(forwarding>=0),
 arrangement text NOT NULL CHECK(arrangement IN ('paid','destination')),notes text NOT NULL,
 CHECK(total=(pricing->>'base')::bigint+packing+pickup+insurance+forwarding),
 CHECK(jsonb_array_length(pricing->'items')>0)
);
CREATE INDEX shipment_date ON shipments(business_date DESC,created DESC,id DESC);
CREATE INDEX ON shipments(sender_id);
CREATE INDEX ON shipments(recipient_id);
CREATE INDEX ON shipments(tariff_id,business_date);
CREATE INDEX shipment_contact ON shipments USING gin ((lower((sender->>'name')||' '||(recipient->>'name'))) gin_trgm_ops);
CREATE TABLE receipts(
 code text PRIMARY KEY CHECK(code=upper(btrim(code)) AND length(code)>0),shipment_id uuid NOT NULL REFERENCES shipments,
 active boolean NOT NULL DEFAULT true,created timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX current_receipt ON receipts(shipment_id) WHERE active;
CREATE INDEX ON receipts USING gin(code gin_trgm_ops);
CREATE TABLE payments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),shipment_id uuid NOT NULL REFERENCES shipments,
 settled boolean NOT NULL,staff_id uuid NOT NULL REFERENCES users,at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(shipment_id,settled)
);
CREATE TABLE profiles(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,config jsonb NOT NULL,
 active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX current_profile ON profiles(lower(name)) WHERE active;
CREATE TABLE print_events(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),shipment_id uuid NOT NULL REFERENCES shipments,receipt text NOT NULL REFERENCES receipts,
 profile_id uuid REFERENCES profiles,staff_id uuid NOT NULL REFERENCES users,
 kind text NOT NULL CHECK(kind IN ('print','replace')),reason text NOT NULL,at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX ON print_events(shipment_id,at DESC);
CREATE TABLE audit(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,at timestamptz NOT NULL DEFAULT clock_timestamp(),
 staff_id uuid REFERENCES users,action text NOT NULL,subject text NOT NULL,details jsonb NOT NULL
);
CREATE FUNCTION preserve_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME IN ('tariffs','profiles','receipts') AND TG_OP='UPDATE' AND OLD.active AND NOT NEW.active AND (to_jsonb(OLD)-'active')=(to_jsonb(NEW)-'active') THEN RETURN NEW; END IF;
 RAISE EXCEPTION 'Historical records cannot be changed';
END $$;
DO $$ DECLARE item text;
BEGIN
 FOREACH item IN ARRAY ARRAY['shipments','tariffs','profiles','receipts','payments','audit','print_events'] LOOP
 EXECUTE format('CREATE TRIGGER preserve BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION preserve_record()',item);
 END LOOP;
END $$;
