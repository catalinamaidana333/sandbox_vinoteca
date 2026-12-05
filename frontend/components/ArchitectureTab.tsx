"use client";

import React, { useState } from "react";

type DiagramKey = "modelo-relacional" | "der-conceptual";
type SqlSnippetKey = "concurrencia" | "triggers" | "rbac" | "indice";

const SQL_SNIPPETS: Record<
  SqlSnippetKey,
  { title: string; subtitle: string; code: string }
> = {
  concurrencia: {
    title: "Concurrencia ACID (T-SQL → PL/pgSQL)",
    subtitle: "Bloqueo pesimista de fila con SELECT ... FOR UPDATE",
    code: `-- PostgreSQL (PL/pgSQL) - Control real de concurrencia
CREATE OR REPLACE FUNCTION sp_registrar_venta(
    p_id_cliente INT, p_id_usuario INT, p_id_vino INT,
    p_cantidad INT, p_precio_unitario NUMERIC
) RETURNS TABLE (id_venta_generada INT, stock_restante INT) AS $$
DECLARE
    v_stock_actual INT;
    v_id_venta INT;
BEGIN
    -- Bloquea la fila del vino hasta el COMMIT o ROLLBACK
    SELECT stock_actual INTO v_stock_actual
    FROM vino
    WHERE id_vino = p_id_vino
    FOR UPDATE;

    IF v_stock_actual < p_cantidad THEN
        RAISE EXCEPTION 'Stock insuficiente (disponible: %, solicitado: %)',
            v_stock_actual, p_cantidad;
    END IF;

    INSERT INTO venta (fecha_hora, monto_total, tipo_comprobante, id_cliente, id_usuario)
    VALUES (NOW(), p_cantidad * p_precio_unitario, 'Factura B', p_id_cliente, p_id_usuario)
    RETURNING id_venta INTO v_id_venta;

    INSERT INTO detalle_venta (cantidad, precio_unitario_historico, porcentaje_descuento, id_vino, id_venta)
    VALUES (p_cantidad, p_precio_unitario, 0, p_id_vino, v_id_venta);

    UPDATE vino SET stock_actual = stock_actual - p_cantidad
    WHERE id_vino = p_id_vino;

    RETURN QUERY SELECT v_id_venta, v_stock_actual - p_cantidad;
END;
$$ LANGUAGE plpgsql;`,
  },
  triggers: {
    title: "Trigger Genérico de Auditoría (JSONB)",
    subtitle: "database/scripts_triggers.sql",
    code: `CREATE OR REPLACE FUNCTION fn_auditar_cambios()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO auditoria_sistema (tabla_afectada, operacion, usuario_rol, fecha_hora, datos_anteriores, datos_nuevos)
        VALUES (TG_TABLE_NAME, TG_OP, CURRENT_USER, NOW(), NULL, to_jsonb(NEW));
        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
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
$$;`,
  },
  rbac: {
    title: "Políticas RBAC en PostgreSQL",
    subtitle: "database/scripts_seguridad.sql",
    code: `-- A) rol_admin: Control total
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO rol_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO rol_admin;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO rol_admin;
GRANT EXECUTE ON ALL PROCEDURES IN SCHEMA public TO rol_admin;

-- B) rol_vendedor: Consulta catálogo, registra ventas y descuenta stock.
--    BLOQUEADO para DELETE o modificar precios en vino.
GRANT SELECT ON ALL TABLES IN SCHEMA public TO rol_vendedor;
GRANT INSERT ON venta, detalle_venta, venta_pago, auditoria_sistema TO rol_vendedor;
GRANT UPDATE (stock_actual) ON vino TO rol_vendedor;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO rol_vendedor;
GRANT EXECUTE ON FUNCTION sp_registrar_venta(INT, INT, INT, INT, NUMERIC) TO rol_vendedor;

-- C) rol_lectura: Solo SELECT
GRANT SELECT ON ALL TABLES IN SCHEMA public TO rol_lectura;`,
  },
  indice: {
    title: "Índice de Cobertura (Covering Index)",
    subtitle: "database/OptimizacionEtapaV.sql",
    code: `-- Equivalente en PostgreSQL a NONCLUSTERED + INCLUDE en SQL Server
CREATE INDEX IF NOT EXISTS idx_venta_fecha_cobertura
ON venta (fecha_hora)
INCLUDE (monto_total);

-- Actualiza histogramas del planificador sobre las 150.000+ filas
ANALYZE venta;`,
  },
};

const MIGRATION_ITEMS = [
  {
    tsql: "WITH (UPDLOCK) / BEGIN TRAN",
    pg: "SELECT ... FOR UPDATE",
    detail: "Bloqueo pesimista de fila dentro de transacciones implícitas.",
  },
  {
    tsql: "SCOPE_IDENTITY()",
    pg: "INSERT ... RETURNING id_venta",
    detail: "Captura atómica de claves generadas sin consultas extra.",
  },
  {
    tsql: "NONCLUSTERED INDEX ... INCLUDE",
    pg: "CREATE INDEX ... INCLUDE",
    detail: "Habilita Index-Only Scans evitando accesos al heap.",
  },
  {
    tsql: "EXECUTE AS USER",
    pg: "SET LOCAL ROLE rol_...",
    detail: "Cambio seguro de privilegios acotado a la transacción actual.",
  },
];

export function ArchitectureTab() {
  const [selectedDiagram, setSelectedDiagram] =
    useState<DiagramKey>("modelo-relacional");
  const [selectedSql, setSelectedSql] = useState<SqlSnippetKey>("concurrencia");
  const [zoomOpen, setZoomOpen] = useState(false);

  const diagramSrc =
    selectedDiagram === "modelo-relacional"
      ? "/diagrams/modelo-relacional.png"
      : "/diagrams/der-conceptual.png";

  const diagramTitle =
    selectedDiagram === "modelo-relacional"
      ? "Modelo Relacional Normalizado (3FN)"
      : "Diagrama Entidad-Relación (DER)";

  return (
    <section className="space-y-5">
      {/* Migration Summary */}
      <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 shadow-2xs">
        <span className="inline-block rounded-full border border-[#6B1D2F]/25 bg-[#6B1D2F]/8 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#6B1D2F]">
          Arquitectura & Migración
        </span>
        <h2 className="mt-2 font-serif text-xl font-semibold text-[#2A1F1D]">
          De SQL Server (T-SQL) a PostgreSQL (PL/pgSQL)
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-[#6B5B57]">
          El sistema nació como proyecto académico en{" "}
          <strong className="text-[#2A1F1D]">SQL Server Express</strong> y fue
          migrado a <strong className="text-[#1E3F32]">PostgreSQL (Neon)</strong>{" "}
          con un backend puente en FastAPI +{" "}
          <code className="font-mono text-xs">psycopg</code> ejecutando SQL puro.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {MIGRATION_ITEMS.map((item) => (
            <div
              key={item.pg}
              className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5"
            >
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                <span className="rounded bg-[#E5DDD2]/70 px-1.5 py-0.5 text-[#6B5B57] line-through">
                  {item.tsql}
                </span>
                <span className="text-[#B8860B]">→</span>
                <span className="rounded bg-[#1E3F32]/10 px-1.5 py-0.5 font-semibold text-[#1E3F32]">
                  {item.pg}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#6B5B57]">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Diagrams Viewer */}
      <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#2A1F1D]">
              Diagramas de Datos
            </h3>
            <p className="text-xs text-[#6B5B57]">
              Artefactos de diseño en{" "}
              <code className="font-mono text-[11px]">/diagrams/</code>
            </p>
          </div>

          <div className="flex rounded-lg border border-[#E5DDD2] bg-[#FAF7F2] p-0.5">
            <button
              type="button"
              onClick={() => setSelectedDiagram("modelo-relacional")}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedDiagram === "modelo-relacional"
                  ? "bg-white text-[#6B1D2F] shadow-2xs"
                  : "text-[#6B5B57]"
              }`}
            >
              Modelo Relacional
            </button>
            <button
              type="button"
              onClick={() => setSelectedDiagram("der-conceptual")}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedDiagram === "der-conceptual"
                  ? "bg-white text-[#6B1D2F] shadow-2xs"
                  : "text-[#6B5B57]"
              }`}
            >
              DER Conceptual
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-[#2A1F1D]">
              {diagramTitle}
            </span>
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="cursor-pointer rounded border border-[#E5DDD2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#6B1D2F] hover:bg-[#F3EDE4]"
            >
              Ampliar diagrama
            </button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={diagramSrc}
            alt={diagramTitle}
            onClick={() => setZoomOpen(true)}
            className="max-h-72 w-full cursor-zoom-in rounded-lg bg-white object-contain p-2"
          />
        </div>
      </div>

      {/* Real SQL Code Viewer */}
      <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-lg font-semibold text-[#2A1F1D]">
            SQL Real del Repositorio
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["concurrencia", "FOR UPDATE"],
                ["triggers", "Triggers JSONB"],
                ["rbac", "Políticas RBAC"],
                ["indice", "Covering Index"],
              ] as [SqlSnippetKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedSql(key)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedSql === key
                    ? "border-[#6B1D2F] bg-[#6B1D2F] text-[#FAF7F2]"
                    : "border-[#E5DDD2] bg-[#FAF7F2] text-[#6B5B57] hover:text-[#2A1F1D]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3">
          <p className="text-xs font-semibold text-[#2A1F1D]">
            {SQL_SNIPPETS[selectedSql].title}
          </p>
          <p className="font-mono text-[11px] text-[#6B5B57]">
            {SQL_SNIPPETS[selectedSql].subtitle}
          </p>
          <pre className="console-scroll mt-2.5 max-h-80 overflow-auto rounded-xl border border-[#2E2522] bg-[#211B19] p-4 font-mono text-[11.5px] leading-relaxed text-[#F5EFE6]">
            <code>{SQL_SNIPPETS[selectedSql].code}</code>
          </pre>
        </div>
      </div>

      {/* Lightbox Modal for Diagram */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-5xl overflow-auto rounded-2xl border border-[#E5DDD2] bg-white p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-serif text-base font-semibold text-[#2A1F1D]">
                {diagramTitle}
              </h4>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="cursor-pointer rounded-lg border border-[#E5DDD2] px-3 py-1 text-xs font-medium text-[#2A1F1D] hover:bg-[#FAF7F2]"
              >
                Cerrar
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={diagramSrc}
              alt={diagramTitle}
              className="h-auto w-full rounded-lg bg-white"
            />
          </div>
        </div>
      )}
    </section>
  );
}
