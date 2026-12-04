-- 1. Tabla de auditoría unificada
CREATE TABLE IF NOT EXISTS auditoria_sistema (
    id_auditoria INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tabla_afectada VARCHAR(50) NOT NULL,
    operacion VARCHAR(10) NOT NULL,
    usuario_rol VARCHAR(100) NOT NULL DEFAULT CURRENT_USER,
    fecha_hora TIMESTAMP NOT NULL DEFAULT NOW(),
    datos_anteriores JSONB NULL,
    datos_nuevos JSONB NULL
);

-- 2. Función de trigger genérica
CREATE OR REPLACE FUNCTION fn_auditar_cambios()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO auditoria_sistema (tabla_afectada, operacion, usuario_rol, fecha_hora, datos_anteriores, datos_nuevos)
        VALUES (TG_TABLE_NAME, TG_OP, CURRENT_USER, NOW(), NULL, to_jsonb(NEW));
        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
        -- En la tabla vino, solo audita si cambió precio_venta o stock_actual
        IF TG_TABLE_NAME = 'vino'
           AND OLD.precio_venta IS NOT DISTINCT FROM NEW.precio_venta
           AND OLD.stock_actual IS NOT DISTINCT FROM NEW.stock_actual THEN
            RETURN NEW;
        END IF;

        INSERT INTO auditoria_sistema (tabla_afectada, operacion, usuario_rol, fecha_hora, datos_anteriores, datos_nuevos)
        VALUES (TG_TABLE_NAME, TG_OP, CURRENT_USER, NOW(), to_jsonb(OLD), to_jsonb(NEW));
        RETURN NEW;

    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO auditoria_sistema (tabla_afectada, operacion, usuario_rol, fecha_hora, datos_anteriores, datos_nuevos)
        VALUES (TG_TABLE_NAME, TG_OP, CURRENT_USER, NOW(), to_jsonb(OLD), NULL);
        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$;

-- 3. Vincular triggers a las tablas clave
DROP TRIGGER IF EXISTS trg_auditoria_vino ON vino;
CREATE TRIGGER trg_auditoria_vino
AFTER INSERT OR UPDATE OR DELETE ON vino
FOR EACH ROW EXECUTE FUNCTION fn_auditar_cambios();

DROP TRIGGER IF EXISTS trg_auditoria_venta ON venta;
CREATE TRIGGER trg_auditoria_venta
AFTER INSERT OR UPDATE OR DELETE ON venta
FOR EACH ROW EXECUTE FUNCTION fn_auditar_cambios();

DROP TRIGGER IF EXISTS trg_auditoria_historial_precio ON historial_precio;
CREATE TRIGGER trg_auditoria_historial_precio
AFTER INSERT OR UPDATE OR DELETE ON historial_precio
FOR EACH ROW EXECUTE FUNCTION fn_auditar_cambios();