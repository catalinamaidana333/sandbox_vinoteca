CREATE OR REPLACE PROCEDURE reset_sandbox(p_id_vino_estrella INT DEFAULT 7)
LANGUAGE plpgsql
AS $$
BEGIN
    -- 1. Eliminar pagos y detalles de ventas recientes del sandbox
    DELETE FROM venta_pago
    WHERE id_venta IN (SELECT id_venta FROM venta WHERE fecha_hora >= '2026-04-01 00:00:00');

    DELETE FROM detalle_venta
    WHERE id_venta IN (SELECT id_venta FROM venta WHERE fecha_hora >= '2026-04-01 00:00:00');

    -- 2. Eliminar ventas recientes del sandbox (conserva 2020-2025 del benchmark y feb-mar 2026 iniciales)
    DELETE FROM venta
    WHERE fecha_hora >= '2026-04-01 00:00:00';

    -- 3. Devolver el stock del vino estrella de prueba a 1
    UPDATE vino
    SET stock_actual = 1
    WHERE id_vino = p_id_vino_estrella;

    -- 4. Vaciar la tabla de auditoría y reiniciar su contador
    TRUNCATE TABLE auditoria_sistema RESTART IDENTITY;
END;
$$;

-- Dar permiso al rol_admin para ejecutar el reinicio
GRANT EXECUTE ON PROCEDURE reset_sandbox(INT) TO rol_admin;