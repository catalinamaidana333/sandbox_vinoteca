"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  fetchAuditoria,
  fetchProductos,
  postResetSandbox,
} from "@/lib/api";
import type {
  ApiResponse,
  AuditoriaRecord,
  BenchmarkSummary,
  PgRole,
  Producto,
  TelemetryEntry,
  ToastMessage,
} from "@/types/vinoteca";

interface SandboxContextValue {
  activeRole: PgRole;
  setActiveRole: (role: PgRole) => void;
  productos: Producto[];
  loadingProductos: boolean;
  refreshProductos: (logToConsole?: boolean) => Promise<void>;
  auditoria: AuditoriaRecord[];
  loadingAuditoria: boolean;
  latestAuditId: number | null;
  refreshAuditoria: (logToConsole?: boolean) => Promise<void>;
  telemetryLogs: TelemetryEntry[];
  pushTelemetry: (source: string, response: ApiResponse<unknown>) => void;
  clearTelemetry: () => void;
  resetting: boolean;
  handleResetSandbox: () => Promise<void>;
  benchmarkSeqResult: BenchmarkSummary | null;
  setBenchmarkSeqResult: (res: BenchmarkSummary | null) => void;
  benchmarkIdxResult: BenchmarkSummary | null;
  setBenchmarkIdxResult: (res: BenchmarkSummary | null) => void;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
}

const SandboxContext = createContext<SandboxContextValue | undefined>(undefined);

function formatTimeNow(): string {
  return new Date().toLocaleTimeString("es-AR", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function SandboxProvider({ children }: { children: React.ReactNode }) {
  const [activeRole, setActiveRole] = useState<PgRole>("rol_vendedor");
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loadingProductos, setLoadingProductos] = useState<boolean>(true);
  const [auditoria, setAuditoria] = useState<AuditoriaRecord[]>([]);
  const [loadingAuditoria, setLoadingAuditoria] = useState<boolean>(true);
  const [latestAuditId, setLatestAuditId] = useState<number | null>(null);
  const [telemetryLogs, setTelemetryLogs] = useState<TelemetryEntry[]>([]);
  const [resetting, setResetting] = useState<boolean>(false);
  const [benchmarkSeqResult, setBenchmarkSeqResult] =
    useState<BenchmarkSummary | null>(null);
  const [benchmarkIdxResult, setBenchmarkIdxResult] =
    useState<BenchmarkSummary | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const pushTelemetry = useCallback(
    (source: string, response: ApiResponse<unknown>) => {
      const entry: TelemetryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: formatTimeNow(),
        source,
        ok: response.ok,
        status_code: response.status_code,
        execution_time_ms: response.execution_time_ms,
        sql_executed: response.sql_executed,
        db_message: response.db_message,
      };
      setTelemetryLogs((prev) => [entry, ...prev].slice(0, 60));
    },
    []
  );

  const clearTelemetry = useCallback(() => {
    setTelemetryLogs([]);
  }, []);

  const refreshProductos = useCallback(
    async (logToConsole = false) => {
      setLoadingProductos(true);
      const res = await fetchProductos();
      if (logToConsole) {
        pushTelemetry("Catálogo", res);
      }
      if (res.ok && Array.isArray(res.data)) {
        setProductos(res.data);
      }
      setLoadingProductos(false);
    },
    [pushTelemetry]
  );

  const refreshAuditoria = useCallback(
    async (logToConsole = false) => {
      setLoadingAuditoria(true);
      const res = await fetchAuditoria();
      if (logToConsole) {
        pushTelemetry("Auditoría", res);
      }
      if (res.ok && Array.isArray(res.data)) {
        setAuditoria((prev) => {
          const newTopId = res.data && res.data.length > 0 ? res.data[0].id_auditoria : null;
          const prevTopId = prev.length > 0 ? prev[0].id_auditoria : null;
          if (newTopId !== null && newTopId !== prevTopId) {
            setLatestAuditId(newTopId);
          }
          return res.data || [];
        });
      }
      setLoadingAuditoria(false);
    },
    [pushTelemetry]
  );

  const handleResetSandbox = useCallback(async () => {
    setResetting(true);
    const res = await postResetSandbox();
    pushTelemetry("Reset Sandbox", res);

    if (res.ok) {
      setLatestAuditId(null);
      setBenchmarkSeqResult(null);
      setBenchmarkIdxResult(null);
      await Promise.all([refreshProductos(false), refreshAuditoria(false)]);
      addToast({
        type: "success",
        title: "Sandbox restaurado",
        description:
          "Ventas de prueba limpiadas, stock del vino estrella en 1 y auditoría reiniciada.",
      });
    } else {
      addToast({
        type: "error",
        title: "Error al restaurar sandbox",
        description: res.db_message,
      });
    }
    setResetting(false);
  }, [addToast, pushTelemetry, refreshAuditoria, refreshProductos]);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      const [prodRes, audRes] = await Promise.all([
        fetchProductos(),
        fetchAuditoria(),
      ]);
      if (!active) return;

      pushTelemetry("Catálogo", prodRes);
      if (prodRes.ok && Array.isArray(prodRes.data)) {
        setProductos(prodRes.data);
      }
      setLoadingProductos(false);

      if (audRes.ok && Array.isArray(audRes.data)) {
        setAuditoria(audRes.data);
      }
      setLoadingAuditoria(false);
    };

    void loadInitial();
    return () => {
      active = false;
    };
  }, [pushTelemetry]);

  return (
    <SandboxContext.Provider
      value={{
        activeRole,
        setActiveRole,
        productos,
        loadingProductos,
        refreshProductos,
        auditoria,
        loadingAuditoria,
        latestAuditId,
        refreshAuditoria,
        telemetryLogs,
        pushTelemetry,
        clearTelemetry,
        resetting,
        handleResetSandbox,
        benchmarkSeqResult,
        setBenchmarkSeqResult,
        benchmarkIdxResult,
        setBenchmarkIdxResult,
        toasts,
        addToast,
        dismissToast,
      }}
    >
      {children}
    </SandboxContext.Provider>
  );
}

export function useSandbox(): SandboxContextValue {
  const ctx = useContext(SandboxContext);
  if (!ctx) {
    throw new Error("useSandbox debe usarse dentro de SandboxProvider.");
  }
  return ctx;
}
