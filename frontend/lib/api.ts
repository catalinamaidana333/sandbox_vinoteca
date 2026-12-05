import type {
  ApiResponse,
  AuditoriaRecord,
  BenchmarkSummary,
  Producto,
  RbacTestRequest,
  VentaRequest,
} from "@/types/vinoteca";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

async function requestApi<T>(
  path: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  const startedAt = performance.now();
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
      cache: "no-store",
    });

    const json = (await res.json()) as ApiResponse<T>;
    return json;
  } catch (err) {
    const elapsed = Number((performance.now() - startedAt).toFixed(2));
    const message =
      err instanceof Error
        ? err.message
        : "No se pudo conectar con el servidor FastAPI.";
    return {
      ok: false,
      status_code: 503,
      execution_time_ms: elapsed,
      sql_executed: `-- Error de red intentando alcanzar ${API_BASE}${path}`,
      db_message: `Error de conexión con backend (${API_BASE}): ${message}`,
      data: null,
    };
  }
}

export function fetchProductos(): Promise<ApiResponse<Producto[]>> {
  return requestApi<Producto[]>("/api/productos");
}

export function postVenta(payload: VentaRequest): Promise<ApiResponse<unknown>> {
  return requestApi<unknown>("/api/venta", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchBenchmark(
  indexed: boolean
): Promise<ApiResponse<BenchmarkSummary>> {
  return requestApi<BenchmarkSummary>(`/api/benchmark?indexed=${indexed}`);
}

export function fetchAuditoria(): Promise<ApiResponse<AuditoriaRecord[]>> {
  return requestApi<AuditoriaRecord[]>("/api/auditoria");
}

export function postRbacTest(
  payload: RbacTestRequest
): Promise<ApiResponse<unknown>> {
  return requestApi<unknown>("/api/rbac-test", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function postResetSandbox(): Promise<ApiResponse<{ reset: boolean }>> {
  return requestApi<{ reset: boolean }>("/api/reset", {
    method: "POST",
  });
}
