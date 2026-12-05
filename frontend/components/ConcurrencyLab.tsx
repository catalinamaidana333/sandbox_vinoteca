"use client";

import React, { useMemo, useState } from "react";
import { useSandbox } from "@/context/SandboxContext";
import { postVenta } from "@/lib/api";
import type { ApiResponse } from "@/types/vinoteca";

interface BoxOutcome {
  label: string;
  vendedor: string;
  response: ApiResponse<unknown> | null;
}

export function ConcurrencyLab() {
  const {
    productos,
    loadingProductos,
    refreshProductos,
    refreshAuditoria,
    pushTelemetry,
  } = useSandbox();

  const [running, setRunning] = useState(false);
  const [boxA, setBoxA] = useState<BoxOutcome>({
    label: "Caja 1",
    vendedor: "Vendedor A (id_usuario: 3)",
    response: null,
  });
  const [boxB, setBoxB] = useState<BoxOutcome>({
    label: "Caja 2",
    vendedor: "Vendedor B (id_usuario: 4)",
    response: null,
  });

  const starWine = useMemo(() => {
    if (productos.length === 0) return null;
    return productos.find((p) => p.id_vino === 7) || productos[0];
  }, [productos]);

  const handleSimulateRace = async () => {
    if (!starWine || running) return;
    setRunning(true);

    const precio = Number(starWine.precio_venta);
    const [resA, resB] = await Promise.all([
      postVenta({
        id_cliente: 1,
        id_usuario: 3,
        id_vino: starWine.id_vino,
        cantidad: 1,
        precio_unitario: precio,
      }),
      postVenta({
        id_cliente: 2,
        id_usuario: 4,
        id_vino: starWine.id_vino,
        cantidad: 1,
        precio_unitario: precio,
      }),
    ]);

    setBoxA({
      label: "Caja 1",
      vendedor: "Vendedor A (id_usuario: 3)",
      response: resA,
    });
    setBoxB({
      label: "Caja 2",
      vendedor: "Vendedor B (id_usuario: 4)",
      response: resB,
    });

    pushTelemetry("Caja 1 · Vendedor A", resA);
    pushTelemetry("Caja 2 · Vendedor B", resB);

    await Promise.all([refreshProductos(false), refreshAuditoria(false)]);
    setRunning(false);
  };

  const renderBoxCard = (box: BoxOutcome) => {
    const res = box.response;
    const isCommit = res?.ok === true;
    const isRollback = res !== null && !res.ok;

    const borderClass = isCommit
      ? "border-[#1E3F32]/45 bg-[#ECFDF5]/45"
      : isRollback
        ? "border-[#B45309]/45 bg-[#FFFBEB]/60"
        : "border-[#E5DDD2] bg-white";

    return (
      <div
        className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${borderClass}`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-serif text-base font-semibold text-[#2A1F1D]">
              {box.label}
            </span>
            {res ? (
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                  isCommit
                    ? "border-[#1E3F32]/30 bg-[#1E3F32] text-white"
                    : "border-[#B45309]/35 bg-[#FEF3C7] text-[#92400E]"
                }`}
              >
                {res.status_code} {isCommit ? "OK · COMMIT" : "Conflict · ROLLBACK"}
              </span>
            ) : (
              <span className="rounded-md border border-[#E5DDD2] bg-[#FAF7F2] px-2 py-0.5 font-mono text-[11px] text-[#6B5B57]">
                En espera
              </span>
            )}
          </div>

          <p className="mt-1 text-xs text-[#6B5B57]">{box.vendedor}</p>

          <div className="mt-3 rounded-lg border border-[#E5DDD2]/80 bg-[#FAF7F2] p-2.5 font-mono text-[11px] text-[#2A1F1D]">
            <div>
              id_vino:{" "}
              <span className="font-semibold">
                {starWine ? starWine.id_vino : "—"}
              </span>{" "}
              · cantidad: <span className="font-semibold">1</span>
            </div>
            <div>
              precio:{" "}
              <span className="font-semibold">
                $
                {starWine
                  ? Number(starWine.precio_venta).toLocaleString("es-AR")
                  : "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-3 min-h-[56px]">
          {running ? (
            <p className="font-mono text-xs text-[#6B5B57] animate-pulse">
              Esperando bloqueo de fila FOR UPDATE...
            </p>
          ) : res ? (
            <div className="space-y-1">
              <p
                className={`text-xs font-medium leading-snug ${
                  isCommit ? "text-[#1E3F32]" : "text-[#92400E]"
                }`}
              >
                {res.db_message}
              </p>
              <p className="font-mono text-[11px] text-[#6B5B57]">
                Latencia: {res.execution_time_ms.toFixed(2)} ms
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#6B5B57]">
              Listo para competir por la última botella disponible.
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-5">
      {/* Intro */}
      <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-full border border-[#6B1D2F]/25 bg-[#6B1D2F]/8 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#6B1D2F]">
              SELECT ... FOR UPDATE
            </span>
            <h2 className="mt-2 font-serif text-xl font-semibold text-[#2A1F1D]">
              Concurrencia y Transacciones ACID
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#6B5B57]">
              Dos cajas registradoras intentan vender la{" "}
              <strong className="font-semibold text-[#2A1F1D]">
                última botella en stock
              </strong>{" "}
              al mismo milisegundo mediante{" "}
              <code className="rounded bg-[#F3EDE4] px-1.5 py-0.5 font-mono text-xs text-[#6B1D2F]">
                Promise.all()
              </code>
              . PostgreSQL serializa el acceso sobre la fila con{" "}
              <code className="rounded bg-[#F3EDE4] px-1.5 py-0.5 font-mono text-xs text-[#1E3F32]">
                FOR UPDATE
              </code>
              , evitando sobreventa.
            </p>
          </div>
        </div>

        {/* Star Wine Showcase */}
        <div className="mt-5 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
          {loadingProductos && !starWine ? (
            <div className="h-16 animate-pulse rounded-lg bg-[#F3EDE4]" />
          ) : starWine ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#B8860B]">
                  Vino Estrella · ID #{starWine.id_vino}
                </p>
                <h3 className="mt-0.5 font-serif text-lg font-semibold text-[#2A1F1D]">
                  {starWine.nombre}{" "}
                  <span className="font-normal text-[#6B5B57]">
                    ({starWine.cosecha})
                  </span>
                </h3>
                <p className="text-xs text-[#6B5B57]">
                  {starWine.bodega} · {starWine.categoria} ·{" "}
                  <span className="font-mono font-medium text-[#2A1F1D]">
                    ${Number(starWine.precio_venta).toLocaleString("es-AR")}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-[#E5DDD2] bg-white px-4 py-2.5 text-center shadow-2xs">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-[#6B5B57]">
                    Stock actual
                  </span>
                  <span
                    className={`font-mono text-2xl font-bold ${
                      starWine.stock_actual > 0
                        ? "text-[#1E3F32]"
                        : "text-[#6B1D2F]"
                    }`}
                  >
                    {starWine.stock_actual}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#6B1D2F]">
              No se encontraron productos. Verificá que el backend esté activo.
            </p>
          )}
        </div>

        {/* Side-by-side Cashiers */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {renderBoxCard(boxA)}
          {renderBoxCard(boxB)}
        </div>

        {/* Action Button */}
        <div className="mt-5 flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleSimulateRace()}
            disabled={running || !starWine}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[#6B1D2F] px-6 py-3 text-sm font-semibold text-[#FAF7F2] shadow-sm transition-all hover:bg-[#531523] disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
            {running
              ? "Disparando transacciones concurrentes..."
              : "Simular Compra Simultánea"}
          </button>

          {starWine && starWine.stock_actual === 0 && (
            <p className="text-center text-xs text-[#6B5B57]">
              El stock actual es <strong>0</strong>: ambas cajas recibirán{" "}
              <code className="font-mono text-[#B45309]">409 ROLLBACK</code>.
              Usá <strong>Restaurar Sandbox</strong> arriba para volver el stock
              a 1.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
