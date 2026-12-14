export type PgRole = "rol_admin" | "rol_vendedor" | "rol_lectura";

export type RbacAction = "select_vinos" | "update_precio" | "delete_vino";

export interface ApiResponse<T = unknown> {
  ok: boolean;
  status_code: number;
  execution_time_ms: number;
  sql_executed: string;
  db_message: string;
  data: T | null;
}

export interface Producto {
  id_vino: number;
  nombre: string;
  cosecha: number;
  graduacion_alcoholica: number | string;
  precio_venta: number | string;
  stock_actual: number;
  stock_minimo: number;
  estado: string;
  categoria: string;
  bodega: string;
}

export interface VentaRequest {
  id_cliente: number;
  id_usuario: number;
  id_vino: number;
  cantidad: number;
  precio_unitario: number;
}

export interface RbacTestRequest {
  rol: PgRole;
  accion: RbacAction;
  id_vino: number;
  nuevo_precio: number;
}

export interface AuditoriaRecord {
  id_auditoria: number;
  tabla_afectada: string;
  operacion: string;
  usuario_rol: string;
  fecha_hora: string;
  datos_anteriores: Record<string, unknown> | null;
  datos_nuevos: Record<string, unknown> | null;
}

export interface BenchmarkSummary {
  indexed_mode: boolean;
  node_type: string | null;
  subplan_node_type: string | null;
  index_name: string | null;
  heap_fetches?: number | null;
  planning_time_ms: number;
  execution_time_ms_pg: number;
  actual_rows: number;
  query_result: {
    total_ventas: number;
    ingresos_totales: number | string;
  } | null;
  explain_plan: Record<string, unknown>;
}

export interface TelemetryEntry {
  id: string;
  timestamp: string;
  source: string;
  ok: boolean;
  status_code: number;
  execution_time_ms: number;
  sql_executed: string;
  db_message: string;
}

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  description?: string;
}
