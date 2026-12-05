"use client";

import React, { useState } from "react";
import { SandboxProvider } from "@/context/SandboxContext";
import { Header } from "@/components/Header";
import { TelemetryConsole } from "@/components/TelemetryConsole";
import { ConcurrencyLab } from "@/components/ConcurrencyLab";
import { BenchmarkLab } from "@/components/BenchmarkLab";
import { RbacAuditLab } from "@/components/RbacAuditLab";
import { ArchitectureTab } from "@/components/ArchitectureTab";
import { ToastContainer } from "@/components/ToastContainer";

type TabId = "concurrencia" | "benchmark" | "rbac" | "arquitectura";

const TABS: { id: TabId; label: string; badge: string }[] = [
  { id: "concurrencia", label: "Concurrencia ACID", badge: "FOR UPDATE" },
  { id: "benchmark", label: "Benchmark Índices", badge: "EXPLAIN" },
  { id: "rbac", label: "Auditoría & RBAC", badge: "TRIGGERS" },
  { id: "arquitectura", label: "Bajo el Capó", badge: "SQL" },
];

function VinotecaLabShell() {
  const [activeTab, setActiveTab] = useState<TabId>("concurrencia");

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2]">
      <Header />

      {/* Split-Screen Laboratory: 60% Left Interactive / 40% Right Fixed Console */}
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-6 px-5 py-6 lg:grid-cols-10 lg:px-8">
        {/* Left Panel (60%) */}
        <div className="flex flex-col gap-5 lg:col-span-6">
          {/* Editorial Tab Navigation */}
          <nav
            aria-label="Módulos del laboratorio"
            className="flex flex-wrap gap-2 rounded-2xl border border-[#E5DDD2] bg-[#F3EDE4]/70 p-2"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-1 min-w-[140px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${
                    isActive
                      ? "border border-[#E5DDD2] bg-white text-[#6B1D2F] shadow-xs"
                      : "text-[#6B5B57] hover:bg-white/60 hover:text-[#2A1F1D]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      isActive
                        ? "bg-[#6B1D2F]/10 text-[#6B1D2F]"
                        : "bg-[#E5DDD2]/70 text-[#6B5B57]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Active Lab Content */}
          <div>
            {activeTab === "concurrencia" && <ConcurrencyLab />}
            {activeTab === "benchmark" && <BenchmarkLab />}
            {activeTab === "rbac" && <RbacAuditLab />}
            {activeTab === "arquitectura" && <ArchitectureTab />}
          </div>
        </div>

        {/* Right Fixed Panel (40%) */}
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-[84px]">
            <TelemetryConsole />
          </div>
        </div>
      </main>

      <ToastContainer />
    </div>
  );
}

export default function Home() {
  return (
    <SandboxProvider>
      <VinotecaLabShell />
    </SandboxProvider>
  );
}
