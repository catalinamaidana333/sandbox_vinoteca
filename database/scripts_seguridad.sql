-- 1. Creación de roles NOLOGIN (idempotente)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_admin') THEN
        CREATE ROLE rol_admin NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_vendedor') THEN
        CREATE ROLE rol_vendedor NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_lectura') THEN
        CREATE ROLE rol_lectura NOLOGIN;
    END IF;
END
$$;

-- Permitir que el usuario actual de Neon asuma estos roles vía SET LOCAL ROLE
EXECUTE format('GRANT rol_admin, rol_vendedor, rol_lectura TO %I', CURRENT_USER);

-- Limpieza previa de permisos
REVOKE ALL ON SCHEMA public FROM rol_admin, rol_vendedor, rol_lectura;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM rol_admin, rol_vendedor, rol_lectura;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM rol_admin, rol_vendedor, rol_lectura;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM rol_admin, rol_vendedor, rol_lectura;

-- Acceso básico al esquema public
GRANT USAGE ON SCHEMA public TO rol_admin, rol_vendedor, rol_lectura;

-- ============================================================================
-- A) rol_admin: Control total
-- ============================================================================
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO rol_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO rol_admin;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO rol_admin;
GRANT EXECUTE ON ALL PROCEDURES IN SCHEMA public TO rol_admin;

-- ============================================================================
-- B) rol_vendedor: Consulta catálogo, registra ventas y descuenta stock.
--    BLOQUEADO para DELETE o modificar precios en vino.
-- ============================================================================
GRANT SELECT ON ALL TABLES IN SCHEMA public TO rol_vendedor;
GRANT INSERT ON venta, detalle_venta, venta_pago, auditoria_sistema TO rol_vendedor;
GRANT UPDATE (stock_actual) ON vino TO rol_vendedor;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO rol_vendedor;
GRANT EXECUTE ON FUNCTION sp_registrar_venta(INT, INT, INT, INT, NUMERIC) TO rol_vendedor;

-- ============================================================================
-- C) rol_lectura: Solo SELECT
-- ============================================================================
GRANT SELECT ON ALL TABLES IN SCHEMA public TO rol_lectura;