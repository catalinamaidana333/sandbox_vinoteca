CREATE OR REPLACE FUNCTION sp_registrar_venta(
    p_id_cliente INT,
    p_id_usuario INT,
    p_id_vino INT,
    p_cantidad INT,
    p_precio_unitario_historico NUMERIC(12,2) DEFAULT NULL
)
RETURNS TABLE (
    resultado TEXT,
    id_venta_generada INT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_stock_actual INT;
    v_precio_unitario NUMERIC(12,2);
    v_subtotal NUMERIC(12,2);
    v_id_venta INT;
BEGIN
    IF p_cantidad <= 0 THEN
        RAISE EXCEPTION 'La cantidad debe ser mayor a cero.';
    END IF;

    -- Bloqueo pesimista a nivel de fila (evita condiciones de carrera entre cajas)
    SELECT stock_actual, COALESCE(p_precio_unitario_historico, precio_venta)
    INTO v_stock_actual, v_precio_unitario
    FROM vino
    WHERE id_vino = p_id_vino
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El vino con ID % no existe.', p_id_vino;
    END IF;

    -- Validación de stock: fuerza ROLLBACK automático si no alcanza
    IF v_stock_actual < p_cantidad THEN
        RAISE EXCEPTION 'Stock insuficiente para el vino ID %. Disponible: %, solicitado: %.',
            p_id_vino, v_stock_actual, p_cantidad
            USING ERRCODE = 'P0001';
    END IF;

    v_subtotal := p_cantidad * v_precio_unitario;

    -- 1. Registrar venta
    INSERT INTO venta (fecha_hora, monto_total, tipo_comprobante, id_cliente, id_usuario)
    VALUES (NOW(), v_subtotal, 'Factura', p_id_cliente, p_id_usuario)
    RETURNING id_venta INTO v_id_venta;

    -- 2. Registrar detalle
    INSERT INTO detalle_venta (cantidad, precio_unitario_historico, porcentaje_descuento, id_vino, id_venta)
    VALUES (p_cantidad, v_precio_unitario, 0.00, p_id_vino, v_id_venta);

    -- 3. Descontar stock
    UPDATE vino
    SET stock_actual = stock_actual - p_cantidad
    WHERE id_vino = p_id_vino;

    RETURN QUERY
    SELECT 'COMMIT: Venta registrada y stock actualizado con éxito.'::TEXT, v_id_venta;
END;
$$;