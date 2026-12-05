"use client";

import React from "react";
import { useSandbox } from "@/context/SandboxContext";
import type { PgRole } from "@/types/vinoteca";

const ROLE_OPTIONS: { value: PgRole; label: string; hint: string }[] = [
  {
    value: "rol_admin",
    label: "rol_admin",
    hint: "Control total (SELECT, UPDATE, DELETE, CALL)",
  },
  {
    value: "rol_vendedor",
    label: "rol_vendedor",
    hint: "Ventas y stock_actual; bloqueado en precios y DELETE",
  },
  {
    value: "rol_lectura",
    label: "rol_lectura",
    hint: "Solo lectura (SELECT)",
  },
];

export function Header() {
  const { activeRole, setActiveRole, handleResetSandbox, resetting } =
    useSandbox();

  const roleBadgeStyle =
    activeRole === "rol_admin"
      ? "bg-[#1E3F32]/10 text-[#1E3F32] border-[#1E3F32]/25"
      : activeRole === "rol_vendedor"
        ? "bg-[#B8860B]/12 text-[#8A6305] border-[#B8860B]/30"
        : "bg-[#6B1D2F]/10 text-[#6B1D2F] border-[#6B1D2F]/25";

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5DDD2] bg-[#FAF7F2]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-5 py-3.5 lg:px-8">
        {/* Brand & Subtitle */}
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#6B1D2F]/25 bg-[#6B1D2F] text-[#FAF7F2] shadow-sm">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 2h8l-1 7a5 5 0 0 1-3 4.58V20m0 0h4m-4 0H8m-1-11h10"
              />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-serif text-xl font-semibold tracking-tight text-[#2A1F1D] sm:text-2xl">
                Vinoteca DB Sandbox
              </h1>
              <span className="hidden rounded-full border border-[#B8860B]/35 bg-[#B8860B]/10 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#8A6305] sm:inline-block">
                Neon PostgreSQL
              </span>
            </div>
            <p className="text-xs tracking-wide text-[#6B5B57] sm:text-[13px]">
              PostgreSQL · Concurrencia ACID · Índices · RBAC
            </p>
          </div>
        </div>

        {/* Controls: Active Role Selector + Reset Sandbox */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-[#E5DDD2] bg-white px-3 py-1.5 shadow-2xs">
            <label
              htmlFor="active-role-select"
              className="text-xs font-medium text-[#6B5B57]"
            >
              Rol activo:
            </label>
            <select
              id="active-role-select"
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as PgRole)}
              className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-xs font-medium outline-none transition-colors ${roleBadgeStyle}`}
              title={
                ROLE_OPTIONS.find((r) => r.value === activeRole)?.hint || ""
              }
            >
              {ROLE_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-white text-[#2A1F1D]"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void handleResetSandbox()}
            disabled={resetting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#6B1D2F] bg-[#6B1D2F] px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] shadow-xs transition-all hover:bg-[#531523] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`h-3.5 w-3.5 ${resetting ? "animate-spin" : ""}`}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {resetting ? "Restaurando..." : "Restaurar Sandbox"}
          </button>
        </div>
      </div>
    </header>
  );
}
