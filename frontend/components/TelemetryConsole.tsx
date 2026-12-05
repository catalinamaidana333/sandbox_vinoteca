"use client";

import React from "react";
import { useSandbox } from "@/context/SandboxContext";
import type { TelemetryEntry } from "@/types/vinoteca";

function getStatusBadge(entry: TelemetryEntry): {
  label: string;
  className: string;
} {
  if (entry.status_code === 403) {
    return {
      label: "DENY 403",
      className:
        "border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]",
    };
  }
  if (!entry.ok || entry.status_code === 409 || entry.status_code >= 400) {
    return {
      label: entry.status_code === 409 ? "ROLLBACK" : `ERROR ${entry.status_code}`,
      className:
        entry.status_code === 409
          ? "border-[#B45309]/35 bg-[#FFFBEB] text-[#B45309]"
          : "border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]",
    };
  }
  return {
    label: "COMMIT",
    className: "border-[#1E3F32]/30 bg-[#ECFDF5] text-[#1E3F32]",
  };
}

export function TelemetryConsole() {
  const { telemetryLogs, clearTelemetry } = useSandbox();

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-[#E5DDD2] bg-[#F3EDE4]/75 shadow-xs">
      {/* Console Header */}
      <div className="flex items-center justify-between border-b border-[#E5DDD2] bg-[#FAF7F2] px-4 py-3 rounded-t-2xl">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1E3F32] opacity-40" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#1E3F32]" />
          </span>
          <div>
            <h2 className="font-serif text-base font-semibold text-[#2A1F1D]">
              Consola de Telemetría SQL
            </h2>
            <p className="font-mono text-[11px] text-[#6B5B57]">
              {telemetryLogs.length}{" "}
              {telemetryLogs.length === 1 ? "operación" : "operaciones"}{" "}
              registradas
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={clearTelemetry}
          disabled={telemetryLogs.length === 0}
          className="cursor-pointer rounded-md border border-[#E5DDD2] bg-white px-2.5 py-1 text-xs font-medium text-[#6B5B57] transition-colors hover:border-[#6B1D2F]/35 hover:text-[#6B1D2F] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Limpiar consola
        </button>
      </div>

      {/* Console Stream */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 lg:max-h-[calc(100vh-140px)]">
        {telemetryLogs.length === 0 ? (
          <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#D5C9B8] bg-[#FAF7F2]/60 p-6 text-center">
            <p className="font-serif text-sm font-medium text-[#2A1F1D]">
              Sin actividad SQL registrada
            </p>
            <p className="mt-1 max-w-xs text-xs text-[#6B5B57]">
              Ejecutá una simulación de concurrencia, un benchmark de índices o
              una prueba RBAC en el panel izquierdo para inspeccionar el SQL
              real.
            </p>
          </div>
        ) : (
          telemetryLogs.map((entry) => {
            const badge = getStatusBadge(entry);
            return (
              <article
                key={entry.id}
                className="rounded-xl border border-[#E5DDD2] bg-white p-3.5 shadow-2xs transition-all"
              >
                {/* Top Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    <span className="rounded bg-[#F3EDE4] px-2 py-0.5 text-[11px] font-medium text-[#6B5B57]">
                      {entry.source}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 font-mono text-[11px] text-[#6B5B57]">
                    <span className="rounded bg-[#FAF7F2] px-1.5 py-0.5 font-semibold text-[#2A1F1D]">
                      {entry.execution_time_ms.toFixed(2)} ms
                    </span>
                    <span>{entry.timestamp}</span>
                  </div>
                </div>

                {/* SQL Block */}
                <pre className="console-scroll mt-2.5 overflow-x-auto rounded-lg border border-[#2E2522] bg-[#211B19] p-2.5 font-mono text-[11.5px] leading-relaxed text-[#F5EFE6]">
                  <code>{entry.sql_executed}</code>
                </pre>

                {/* Native PostgreSQL Message */}
                <div className="mt-2 flex items-start gap-2 rounded-lg bg-[#FAF7F2] px-2.5 py-2 text-xs">
                  <span className="mt-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8860B]">
                    PG:
                  </span>
                  <p className="font-mono text-[11.5px] leading-snug text-[#2A1F1D] break-words">
                    {entry.db_message}
                  </p>
                </div>
              </article>
            );
          })
        )}
      </div>
    </aside>
  );
}
