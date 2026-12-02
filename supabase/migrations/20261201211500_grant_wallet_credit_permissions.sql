GRANT UPDATE ON TABLE public.profiles TO service_role;

DO $$
DECLARE
  credit_function RECORD;
BEGIN
  FOR credit_function IN
    SELECT oid::regprocedure AS signature
    FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace
      AND proname = 'credit_wallet_from_fapshi'
  LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', credit_function.signature);
  END LOOP;
END
$$;
