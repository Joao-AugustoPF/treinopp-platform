DO $$
BEGIN
    IF to_regclass('public.academias') IS NOT NULL
       OR to_regclass('public.usuarios') IS NOT NULL
       OR to_regclass('public.vinculos') IS NOT NULL THEN
        RAISE EXCEPTION 'As tabelas da migração ainda existem';
    END IF;
END;
$$;
