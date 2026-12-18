CREATE FUNCTION set_trial_cancel_by_default()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.has_trial AND NEW.trial_end IS NOT NULL AND NEW.cancel_by IS NULL THEN
    NEW.cancel_by := NEW.trial_end - 2;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER services_trial_cancel_by_default
BEFORE INSERT OR UPDATE ON services
FOR EACH ROW EXECUTE FUNCTION set_trial_cancel_by_default();