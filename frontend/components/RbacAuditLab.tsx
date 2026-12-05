"use client";

import React, { useState } from "react";
import { useSandbox } from "@/context/SandboxContext";
import { postRbacTest } from "@/lib/api";
import type { ApiResponse, RbacAction } from "@/types/vinoteca";

function formatJsonDiff(
  oldData: Record<string, unknown> | null,
  newData: Record<string, unknown> | null
): string {
  if (!oldData && newData) {
    const keys = ["id_vino", "nombre", "precio_venta", "stock_actual", "id_venta", "monto_total"];
    const summary = keys
      .filter((k) => newData[k] !== undefined)
      .map((k) => `${k}: ${String(newData[k])}`)
      .join(" · ");
    return summary || JSON.stringify(newData);
  }
  if (oldData && !newData) {
    return `Eliminado: ${oldData.nombre ? String(oldData.nombre) : JSON.stringify(oldData)}`;
  }
  if (oldData && newData) {
    const diffs: string[] = [];
    for (const key of ["precio_venta", "stock_actual", "estado"]) {
      if (oldData[key] !== newData[key]) {
        diffs.push(`${key}: ${String(oldData[key])} → ${String(newData[key])}`);
      }
    }
    return diffs.length > 0 ? diffs.join(" · ") : "Sin cambios en columnas clave";
  }
  return "—";
}

export function RbacAuditLab() {
  const {
    activeRole,
    productos,
    auditoria,
    loadingAuditoria,
    latestAuditId,
    refreshProductos,
    refreshAuditoria,
    pushTelemetry,
  } = useSandbox();

  const [selectedWineId, setSelectedWineId] = useState<number>(7);
  const [nuevoPrecio, setNuevoPrecio] = useState<string>("32000");
  const [runningAction, setRunningAction] = useState<RbacAction | null>(null);
  const [lastResponse, setLastResponse] = useState<ApiResponse<unknown> | null>(
    null
  );

  const executeRbac = async (accion: RbacAction) => {
    setRunningAction(accion);
    const parsedPrice = Number(nuevoPrecio);
    const res = await postRbacTest({
      rol: activeRole,
      accion,
      id_vino: selectedWineId,
      nuevo_precio: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : 32000,
    });

    setLastResponse(res);
    pushTelemetry(`RBAC (${activeRole}) · ${accion}`, res);

    if (res.ok && accion !== "select_vinos") {
      await Promise.all([refreshProductos(false), refreshAuditoria(false)]);
    } else {
      await refreshAuditoria(false);
    }
    setRunningAction(null);
  };

  return (
    <section className="space-y-5">
      {/* RBAC Test Card */}
      <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block rounded-full border border-[#B8860B]/30 bg-[#B8860B]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#8A6305]">
              SET LOCAL ROLE {activeRole}
            </span>
            <h2 className="mt-2 font-serif text-xl font-semibold text-[#2A1F1D]">
              Prueba de Roles (RBAC) y Auditoría Automática
            </h2>
          </div>
        </div>

        <p className="mt-1 text-sm leading-relaxed text-[#6B5B57]">
          Ejecutá operaciones reales bajo el rol seleccionado en la barra
          superior. Los botones permanecen activos para todos los roles para que
          puedas observar el rechazo nativo{" "}
          <code className="rounded bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-xs text-[#B91C1C]">
            403 InsufficientPrivilege
          </code>{" "}
          de PostgreSQL o el registro automático del trigger cuando el cambio es
          permitido.
        </p>

        {/* Form Controls */}
        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="rbac-wine-select"
              className="block text-xs font-semibold text-[#2A1F1D]"
            >
              Vino objetivo
            </label>
            <select
              id="rbac-wine-select"
              value={selectedWineId}
              onChange={(e) => setSelectedWineId(Number(e.target.value))}
              className="mt-1.5 w-full cursor-pointer rounded-lg border border-[#E5DDD2] bg-white px-3 py-2 text-xs text-[#2A1F1D] outline-none focus:border-[#6B1D2F]"
            >
              {productos.length > 0 ? (
                productos.map((p) => (
                  <option key={p.id_vino} value={p.id_vino}>
                    #{p.id_vino} · {p.nombre} ($
                    {Number(p.precio_venta).toLocaleString("es-AR")} · stock:{" "}
                    {p.stock_actual})
                  </option>
                ))
              ) : (
                <option value={7}>#7 · Vino Estrella</option>
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="rbac-price-input"
              className="block text-xs font-semibold text-[#2A1F1D]"
            >
              Nuevo precio de venta (ARS)
            </label>
            <input
              id="rbac-price-input"
              type="number"
              min="1"
              step="100"
              value={nuevoPrecio}
              onChange={(e) => setNuevoPrecio(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E5DDD2] bg-white px-3 py-2 font-mono text-xs text-[#2A1F1D] outline-none focus:border-[#6B1D2F]"
            />
          </div>
        </div>

        {/* Action Buttons - Intentionally NEVER disabled by role */}
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void executeRbac("select_vinos")}
            disabled={runningAction !== null}
            className="cursor-pointer rounded-xl border border-[#1E3F32]/35 bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#1E3F32] transition-colors hover:bg-[#D1FAE5] disabled:opacity-55"
          >
            {runningAction === "select_vinos"
              ? "Consultando..."
              : "1. SELECT Vino (Lectura)"}
          </button>

          <button
            type="button"
            onClick={() => void executeRbac("update_precio")}
            disabled={runningAction !== null}
            className="cursor-pointer rounded-xl border border-[#B8860B]/45 bg-[#FFFBEB] px-4 py-2.5 text-xs font-semibold text-[#8A6305] transition-colors hover:bg-[#FEF3C7] disabled:opacity-55"
          >
            {runningAction === "update_precio"
              ? "Actualizando..."
              : "2. UPDATE Precio (Solo Admin)"}
          </button>

          <button
            type="button"
            onClick={() => void executeRbac("delete_vino")}
            disabled={runningAction !== null}
            className="cursor-pointer rounded-xl border border-[#6B1D2F]/40 bg-[#6B1D2F] px-4 py-2.5 text-xs font-semibold text-[#FAF7F2] transition-colors hover:bg-[#531523] disabled:opacity-55"
          >
            {runningAction === "delete_vino"
              ? "Intentando DELETE..."
              : "3. DELETE Vino (Solo Admin)"}
          </button>
        </div>

        {/* Inline RBAC Outcome Banner */}
        {lastResponse && (
          <div
            className={`mt-4 rounded-xl border p-3.5 ${
              lastResponse.ok
                ? "border-[#1E3F32]/30 bg-[#ECFDF5]/60"
                : lastResponse.status_code === 403
                  ? "border-[#B91C1C]/35 bg-[#FEF2F2]"
                  : "border-[#B45309]/35 bg-[#FFFBEB]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`font-mono text-xs font-semibold ${
                  lastResponse.ok
                    ? "text-[#1E3F32]"
                    : lastResponse.status_code === 403
                      ? "text-[#B91C1C]"
                      : "text-[#92400E]"
                }`}
              >
                HTTP {lastResponse.status_code} ·{" "}
                {lastResponse.ok
                  ? "Operación autorizada"
                  : lastResponse.status_code === 403
                    ? "Permiso denegado por PostgreSQL"
                    : "Restricción de integridad / rollback"}
              </span>
              <span className="font-mono text-[11px] text-[#6B5B57]">
                {lastResponse.execution_time_ms.toFixed(2)} ms
              </span>
            </div>
            <p className="mt-1 font-mono text-xs text-[#2A1F1D]">
              {lastResponse.db_message}
            </p>
          </div>
        )}
      </div>

      {/* Real-time Audit Table */}
      <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#2A1F1D]">
              Auditoría en Tiempo Real (
              <span className="font-mono text-sm font-normal text-[#6B5B57]">
                auditoria_sistema
              </span>
              )
            </h3>
            <p className="text-xs text-[#6B5B57]">
              Registros generados automáticamente por el trigger{" "}
              <code className="font-mono text-[#6B1D2F]">
                fn_auditar_cambios()
              </code>{" "}
              en formato <code className="font-mono">JSONB</code>.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void refreshAuditoria(true)}
            disabled={loadingAuditoria}
            className="cursor-pointer rounded-lg border border-[#E5DDD2] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#2A1F1D] hover:border-[#6B1D2F]/35"
          >
            {loadingAuditoria ? "Actualizando..." : "Refrescar tabla"}
          </button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5DDD2]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#F3EDE4] text-[#2A1F1D]">
              <tr>
                <th className="px-3 py-2.5 font-mono text-[11px] font-semibold">
                  ID
                </th>
                <th className="px-3 py-2.5 font-semibold">Operación</th>
                <th className="px-3 py-2.5 font-semibold">Tabla</th>
                <th className="px-3 py-2.5 font-semibold">Rol / Usuario</th>
                <th className="px-3 py-2.5 font-semibold">Cambios (JSONB)</th>
                <th className="px-3 py-2.5 font-semibold">Fecha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DDD2] bg-white">
              {auditoria.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-[#6B5B57]"
                  >
                    No hay eventos de auditoría todavía. Modificá un precio con{" "}
                    <code className="font-mono">rol_admin</code> o registrá una
                    venta en la Pestaña 1 para disparar el trigger.
                  </td>
                </tr>
              ) : (
                auditoria.map((row) => {
                  const isNewest = row.id_auditoria === latestAuditId;
                  return (
                    <tr
                      key={row.id_auditoria}
                      className={`transition-colors ${
                        isNewest
                          ? "bg-[#ECFDF5]/70 ring-1 ring-inset ring-[#1E3F32]/30"
                          : "hover:bg-[#FAF7F2]"
                      }`}
                    >
                      <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-[#2A1F1D]">
                        #{row.id_auditoria}
                        {isNewest && (
                          <span className="ml-1.5 rounded bg-[#1E3F32] px-1.5 py-0.5 text-[9px] uppercase text-white">
                            Nuevo
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            row.operacion === "INSERT"
                              ? "bg-[#ECFDF5] text-[#1E3F32]"
                              : row.operacion === "UPDATE"
                                ? "bg-[#FFFBEB] text-[#92400E]"
                                : "bg-[#FEF2F2] text-[#B91C1C]"
                          }`}
                        >
                          {row.operacion}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-[#2A1F1D]">
                        {row.tabla_afectada}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-[#6B5B57]">
                        {row.usuario_rol}
                      </td>
                      <td className="max-w-xs px-3 py-2.5 font-mono text-[11px] text-[#2A1F1D]">
                        {formatJsonDiff(row.datos_anteriores, row.datos_nuevos)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-[#6B5B57]">
                        {new Date(row.fecha_hora).toLocaleTimeString("es-AR", {
                          hour12: false,
                        })}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
