"use client";

import React, { useState } from "react";
import { useSandbox } from "@/context/SandboxContext";
import { fetchBenchmark } from "@/lib/api";

export function BenchmarkLab() {
  const {
    pushTelemetry,
    benchmarkSeqResult: seqResult,
    setBenchmarkSeqResult: setSeqResult,
    benchmarkIdxResult: idxResult,
    setBenchmarkIdxResult: setIdxResult,
  } = useSandbox();
  const [loadingMode, setLoadingMode] = useState<"seq" | "idx" | null>(null);
  const [activePlanView, setActivePlanView] = useState<"seq" | "idx">("idx");

  const runBenchmark = async (indexed: boolean) => {
    const mode = indexed ? "idx" : "seq";
    setLoadingMode(mode);
    const res = await fetchBenchmark(indexed);
    pushTelemetry(
      indexed ? "Benchmark · Index Scan" : "Benchmark · Seq Scan",
      res
    );

    if (res.ok && res.data) {
      if (indexed) {
        setIdxResult(res.data);
        setActivePlanView("idx");
      } else {
        setSeqResult(res.data);
        setActivePlanView("seq");
      }
    }
    setLoadingMode(null);
  };

  const seqMs = seqResult?.execution_time_ms_pg ?? null;
  const idxMs = idxResult?.execution_time_ms_pg ?? null;
  const maxMs = Math.max(seqMs ?? 0, idxMs ?? 0, 1);

  const improvementPct =
    seqMs !== null && idxMs !== null && seqMs > 0
      ? (((seqMs - idxMs) / seqMs) * 100).toFixed(1)
      : null;

  const speedupFactor =
    seqMs !== null && idxMs !== null && idxMs > 0
      ? (seqMs / idxMs).toFixed(1)
      : null;

  const displayedPlan =
    activePlanView === "seq" ? seqResult : idxResult || seqResult;

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 shadow-2xs">
        <span className="inline-block rounded-full border border-[#1E3F32]/25 bg-[#1E3F32]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#1E3F32]">
          idx_venta_fecha_cobertura (INCLUDE monto_total)
        </span>
        <h2 className="mt-2 font-serif text-xl font-semibold text-[#2A1F1D]">
          Benchmark de Optimización sobre 150.000+ Ventas
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-[#6B5B57]">
          Compará el costo real de ejecutar una agregación histórica (
          <code className="rounded bg-[#F3EDE4] px-1.5 py-0.5 font-mono text-xs text-[#2A1F1D]">
            COUNT(*) + SUM(monto_total)
          </code>
          ) forzando un{" "}
          <strong className="text-[#2A1F1D]">Sequential Scan</strong> versus un{" "}
          <strong className="text-[#1E3F32]">Index-Only Scan</strong> usando un
          índice de cobertura.
        </p>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void runBenchmark(false)}
            disabled={loadingMode !== null}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] px-4 py-2.5 text-xs font-semibold text-[#92400E] transition-all hover:bg-[#FEF3C7] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {loadingMode === "seq"
              ? "Ejecutando Seq Scan..."
              : "Forzar Seq Scan (indexed=false)"}
          </button>

          <button
            type="button"
            onClick={() => void runBenchmark(true)}
            disabled={loadingMode !== null}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#1E3F32] bg-[#1E3F32] px-4 py-2.5 text-xs font-semibold text-[#FAF7F2] shadow-xs transition-all hover:bg-[#163026] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {loadingMode === "idx"
              ? "Ejecutando Index Scan..."
              : "Usar Index Scan (indexed=true)"}
          </button>
        </div>

        {/* Visual Comparison Bars */}
        <div className="mt-6 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-base font-semibold text-[#2A1F1D]">
              Comparativa de Ejecución (PostgreSQL{" "}
              <span className="font-mono text-xs font-normal text-[#6B5B57]">
                EXPLAIN ANALYZE
              </span>
              )
            </h3>
            {improvementPct !== null && (
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[#1E3F32]/30 bg-[#ECFDF5] px-3 py-0.5 font-mono text-xs font-semibold text-[#1E3F32]">
                  {Number(improvementPct) >= 0
                    ? `${improvementPct}% más rápido`
                    : `${Math.abs(Number(improvementPct))}% variación`}
                </span>
                {speedupFactor && (
                  <span className="rounded-full border border-[#B8860B]/30 bg-[#B8860B]/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#8A6305]">
                    {speedupFactor}x
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 space-y-3.5">
            {/* Seq Scan Bar */}
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-[#2A1F1D]">
                  Sequential Scan{" "}
                  <span className="font-mono text-[11px] text-[#6B5B57]">
                    ({seqResult?.subplan_node_type || seqResult?.node_type || "pendiente"})
                  </span>
                </span>
                <span className="font-mono font-semibold text-[#92400E]">
                  {seqMs !== null ? `${seqMs.toFixed(3)} ms` : "—"}
                </span>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#E5DDD2]">
                <div
                  className="h-full rounded-full bg-[#B45309] transition-all duration-500"
                  style={{
                    width:
                      seqMs !== null
                        ? `${Math.max((seqMs / maxMs) * 100, 4)}%`
                        : "0%",
                  }}
                />
              </div>
            </div>

            {/* Index Scan Bar */}
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-[#2A1F1D]">
                  Index / Index-Only Scan{" "}
                  <span className="font-mono text-[11px] text-[#6B5B57]">
                    ({idxResult?.subplan_node_type || idxResult?.node_type || "pendiente"})
                  </span>
                </span>
                <span className="font-mono font-semibold text-[#1E3F32]">
                  {idxMs !== null ? `${idxMs.toFixed(3)} ms` : "—"}
                </span>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#E5DDD2]">
                <div
                  className="h-full rounded-full bg-[#1E3F32] transition-all duration-500"
                  style={{
                    width:
                      idxMs !== null
                        ? `${Math.max((idxMs / maxMs) * 100, 4)}%`
                        : "0%",
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* EXPLAIN ANALYZE Inspector */}
        {displayedPlan && (
          <div className="mt-5 rounded-xl border border-[#E5DDD2] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DDD2] pb-3">
              <div>
                <h4 className="font-serif text-sm font-semibold text-[#2A1F1D]">
                  Plan de Ejecución (EXPLAIN ANALYZE)
                </h4>
                <p className="font-mono text-[11px] text-[#6B5B57]">
                  Índice usado:{" "}
                  <span className="font-semibold text-[#1E3F32]">
                    {displayedPlan.index_name || "Ninguno (lectura secuencial)"}
                  </span>{" "}
                  · Planning:{" "}
                  <span className="font-semibold">
                    {displayedPlan.planning_time_ms} ms
                  </span>{" "}
                  · Execution:{" "}
                  <span className="font-semibold">
                    {displayedPlan.execution_time_ms_pg} ms
                  </span>
                  {displayedPlan.heap_fetches !== undefined &&
                    displayedPlan.heap_fetches !== null && (
                      <>
                        {" "}
                        · Heap Fetches:{" "}
                        <span
                          className={`font-semibold ${
                            displayedPlan.heap_fetches === 0
                              ? "text-[#1E3F32]"
                              : "text-[#92400E]"
                          }`}
                        >
                          {displayedPlan.heap_fetches}
                        </span>
                      </>
                    )}
                </p>
              </div>

              {seqResult && idxResult && (
                <div className="flex rounded-lg border border-[#E5DDD2] bg-[#FAF7F2] p-0.5">
                  <button
                    type="button"
                    onClick={() => setActivePlanView("seq")}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      activePlanView === "seq"
                        ? "bg-white text-[#92400E] shadow-2xs"
                        : "text-[#6B5B57]"
                    }`}
                  >
                    Ver Seq Scan
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePlanView("idx")}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      activePlanView === "idx"
                        ? "bg-white text-[#1E3F32] shadow-2xs"
                        : "text-[#6B5B57]"
                    }`}
                  >
                    Ver Index Scan
                  </button>
                </div>
              )}
            </div>

            {displayedPlan.query_result && (
              <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-[#FAF7F2] p-3 font-mono text-xs">
                <div>
                  <span className="text-[#6B5B57]">total_ventas: </span>
                  <span className="font-semibold text-[#2A1F1D]">
                    {Number(
                      displayedPlan.query_result.total_ventas
                    ).toLocaleString("es-AR")}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B5B57]">ingresos_totales: </span>
                  <span className="font-semibold text-[#2A1F1D]">
                    $
                    {Number(
                      displayedPlan.query_result.ingresos_totales
                    ).toLocaleString("es-AR")}
                  </span>
                </div>
              </div>
            )}

            <pre className="console-scroll mt-3 max-h-64 overflow-auto rounded-lg border border-[#2E2522] bg-[#211B19] p-3 font-mono text-[11px] leading-relaxed text-[#F5EFE6]">
              <code>
                {JSON.stringify(displayedPlan.explain_plan, null, 2)}
              </code>
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
