-- 1. Desactivar trigger de auditoría temporalmente para la carga masiva
ALTER TABLE venta DISABLE TRIGGER trg_auditoria_venta;

-- 2. Poblar 150.000 ventas históricas sintéticas (2020-01-01 a 2025-12-31)
INSERT INTO venta (fecha_hora, monto_total, tipo_comprobante, id_cliente, id_usuario)
SELECT
    TIMESTAMP '2020-01-01 00:00:00' + (random() * (INTERVAL '2190 days')),
    ROUND((15000 + random() * 250000)::NUMERIC, 2),
    (ARRAY['Factura A', 'Factura B', 'Ticket'])[1 + floor(random() * 3)::INT],
    1 + floor(random() * 8)::INT,
    1 + floor(random() * 8)::INT
FROM generate_series(1, 150000);

-- 3. Reactivar trigger de auditoría
ALTER TABLE venta ENABLE TRIGGER trg_auditoria_venta;

-- 4. Crear índice de cobertura (equivalente a NONCLUSTERED + INCLUDE en SQL Server)
CREATE INDEX IF NOT EXISTS idx_venta_fecha_cobertura
ON venta (fecha_hora)
INCLUDE (monto_total);

-- 5. Actualizar estadísticas del planificador de PostgreSQL
ANALYZE venta;