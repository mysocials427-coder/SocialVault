GRANT SELECT ON TABLE public.profiles TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.push_subscriptions
TO service_role;

DO $$
DECLARE
  subscription_id_sequence TEXT;
BEGIN
  subscription_id_sequence := pg_get_serial_sequence('public.push_subscriptions', 'id');
  IF subscription_id_sequence IS NOT NULL THEN
    EXECUTE format(
      'GRANT USAGE, SELECT ON SEQUENCE %s TO service_role',
      subscription_id_sequence
    );
  END IF;
END
$$;
