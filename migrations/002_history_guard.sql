CREATE OR REPLACE FUNCTION preserve_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME IN ('tariffs','profiles','receipts') AND TG_OP='UPDATE' THEN
   IF OLD.active AND NOT NEW.active AND (to_jsonb(OLD)-'active')=(to_jsonb(NEW)-'active') THEN
     RETURN NEW;
   END IF;
 END IF;
 RAISE EXCEPTION 'Historical records cannot be changed';
END $$;
