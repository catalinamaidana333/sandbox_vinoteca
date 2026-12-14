import os
import time
from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from psycopg import sql

from db import build_response, close_pool, format_pg_error, get_database_url, get_pool
from schemas import ApiResponse, RbacTestRequest, VentaRequest


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Gestiona el ciclo de vida de la app cerrando el pool al finalizar."""
    yield
    close_pool()


app = FastAPI(
    title="Sandbox Vinoteca API",
    description="Backend puente en FastAPI + psycopg (SQL puro) para el Laboratorio Interactivo de Base de Datos.",
    version="1.0.0",
    lifespan=lifespan,
)

# Configuración de CORS para Next.js local y despliegues en Vercel
allowed_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
frontend_url = os.getenv("FRONTEND_URL")
if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=ApiResponse, tags=["Sistema"])
def health_check():
    """Verifica conectividad básica con la API y PostgreSQL."""
    start = time.perf_counter()
    query = "SELECT current_user, version();"
    try:
        with get_pool().connection() as conn:
            row = conn.execute(query).fetchone()
        return build_response(
            ok=True,
            status_code=200,
            start_time=start,
            sql_executed=query,
            db_message="Conexión activa con PostgreSQL.",
            data=row,
        )
    except psycopg.Error as exc:
        return build_response(
            ok=False,
            status_code=500,
            start_time=start,
            sql_executed=query,
            db_message=format_pg_error(exc),
        )


@app.get("/api/productos", response_model=ApiResponse, tags=["Catálogo"])
def listar_productos():
    """Devuelve los vinos del catálogo con su stock y precio actual."""
    start = time.perf_counter()
    query = """
        SELECT
            v.id_vino,
            v.nombre,
            v.cosecha,
            v.graduacion_alcoholica,
            v.precio_venta,
            v.stock_actual,
            v.stock_minimo,
            v.estado,
            c.nombre_categoria AS categoria,
            b.nombre AS bodega
        FROM vino v
        JOIN categoria c ON v.id_categoria = c.id_categoria
        JOIN bodega b ON v.id_bodega = b.id_bodega
        ORDER BY v.id_vino;
    """.strip()

    try:
        with get_pool().connection() as conn:
            rows = conn.execute(query).fetchall()
        return build_response(
            ok=True,
            status_code=200,
            start_time=start,
            sql_executed=query,
            db_message=f"Se obtuvieron {len(rows)} productos del catálogo.",
            data=rows,
        )
    except psycopg.Error as exc:
        return build_response(
            ok=False,
            status_code=500,
            start_time=start,
            sql_executed=query,
            db_message=format_pg_error(exc),
        )


@app.post("/api/venta", response_model=ApiResponse, tags=["Transacciones"])
def registrar_venta(body: VentaRequest):
    """Ejecuta sp_registrar_venta con bloqueo FOR UPDATE; devuelve 409 si hay rollback por stock."""
    start = time.perf_counter()
    query_template = "SELECT * FROM sp_registrar_venta(%s, %s, %s, %s, %s);"
    sql_display = (
        f"SELECT * FROM sp_registrar_venta("
        f"{body.id_cliente}, {body.id_usuario}, {body.id_vino}, {body.cantidad}, {body.precio_unitario});"
    )

    try:
        with get_pool().connection() as conn:
            with conn.transaction():
                result = conn.execute(
                    query_template,
                    (
                        body.id_cliente,
                        body.id_usuario,
                        body.id_vino,
                        body.cantidad,
                        body.precio_unitario,
                    ),
                ).fetchone()

        return build_response(
            ok=True,
            status_code=200,
            start_time=start,
            sql_executed=sql_display,
            db_message="COMMIT: Venta registrada y stock actualizado correctamente.",
            data=result,
        )
    except psycopg.Error as exc:
        return build_response(
            ok=False,
            status_code=409,
            start_time=start,
            sql_executed=sql_display,
            db_message=f"ROLLBACK: {format_pg_error(exc)}",
            data=None,
        )


def _find_scan_node(node: dict) -> dict | None:
    """Busca recursivamente el nodo de escaneo (Index Only Scan, Index Scan o Seq Scan) en el plan."""
    node_type = node.get("Node Type", "")
    if "Scan" in node_type:
        return node
    for child in node.get("Plans") or []:
        found = _find_scan_node(child)
        if found is not None:
            return found
    return None


@app.get("/api/benchmark", response_model=ApiResponse, tags=["Optimización"])
def ejecutar_benchmark(
    indexed: bool = Query(
        default=True,
        description="Si es false, fuerza Sequential Scan desactivando índices en la transacción.",
    ),
):
    """Compara el plan EXPLAIN ANALYZE con y sin uso del índice de cobertura idx_venta_fecha_cobertura."""
    start = time.perf_counter()
    target_query = (
        "SELECT COUNT(*) AS total_ventas, COALESCE(SUM(monto_total), 0) AS ingresos_totales "
        "FROM venta "
        "WHERE fecha_hora BETWEEN '2025-11-01 00:00:00' AND '2025-12-31 23:59:59'"
    )
    explain_query = f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) {target_query};"

    if indexed:
        sql_display = explain_query
    else:
        sql_display = (
            "BEGIN;\n"
            "SET LOCAL enable_indexscan = off;\n"
            "SET LOCAL enable_bitmapscan = off;\n"
            "SET LOCAL enable_indexonlyscan = off;\n"
            f"{explain_query}\n"
            "COMMIT;"
        )

    try:
        with get_pool().connection() as conn:
            with conn.transaction():
                if not indexed:
                    conn.execute("SET LOCAL enable_indexscan = off;")
                    conn.execute("SET LOCAL enable_bitmapscan = off;")
                    conn.execute("SET LOCAL enable_indexonlyscan = off;")

                explain_row = conn.execute(explain_query).fetchone()
                agg_row = conn.execute(f"{target_query};").fetchone()

        plan_json = explain_row["QUERY PLAN"][0]
        root_plan = plan_json.get("Plan", {})
        scan_node = _find_scan_node(root_plan) or {}

        summary = {
            "indexed_mode": indexed,
            "node_type": root_plan.get("Node Type"),
            "subplan_node_type": scan_node.get("Node Type"),
            "index_name": scan_node.get("Index Name"),
            "heap_fetches": scan_node.get("Heap Fetches"),
            "planning_time_ms": plan_json.get("Planning Time"),
            "execution_time_ms_pg": plan_json.get("Execution Time"),
            "actual_rows": root_plan.get("Actual Rows"),
            "query_result": agg_row,
            "explain_plan": plan_json,
        }

        mode_label = "CON índice (idx_venta_fecha_cobertura)" if indexed else "SIN índice (Sequential Scan forzado)"
        return build_response(
            ok=True,
            status_code=200,
            start_time=start,
            sql_executed=sql_display,
            db_message=f"Benchmark ejecutado {mode_label}.",
            data=summary,
        )
    except psycopg.Error as exc:
        return build_response(
            ok=False,
            status_code=500,
            start_time=start,
            sql_executed=sql_display,
            db_message=format_pg_error(exc),
        )


@app.get("/api/auditoria", response_model=ApiResponse, tags=["Auditoría"])
def obtener_auditoria():
    """Devuelve los últimos 20 eventos registrados en auditoria_sistema por los triggers."""
    start = time.perf_counter()
    query = """
        SELECT
            id_auditoria,
            tabla_afectada,
            operacion,
            usuario_rol,
            fecha_hora,
            datos_anteriores,
            datos_nuevos
        FROM auditoria_sistema
        ORDER BY id_auditoria DESC
        LIMIT 20;
    """.strip()

    try:
        with get_pool().connection() as conn:
            rows = conn.execute(query).fetchall()
        return build_response(
            ok=True,
            status_code=200,
            start_time=start,
            sql_executed=query,
            db_message=f"Se recuperaron {len(rows)} registros de auditoría.",
            data=rows,
        )
    except psycopg.Error as exc:
        return build_response(
            ok=False,
            status_code=500,
            start_time=start,
            sql_executed=query,
            db_message=format_pg_error(exc),
        )


@app.post("/api/rbac-test", response_model=ApiResponse, tags=["Seguridad RBAC"])
def probar_rbac(body: RbacTestRequest):
    """Prueba permisos de rol_admin, rol_vendedor o rol_lectura usando SET LOCAL ROLE."""
    start = time.perf_counter()

    if body.accion == "select_vinos":
        op_sql = "SELECT id_vino, nombre, precio_venta, stock_actual FROM vino WHERE id_vino = %s;"
        op_params = (body.id_vino,)
        op_display = f"SELECT id_vino, nombre, precio_venta, stock_actual FROM vino WHERE id_vino = {body.id_vino};"
    elif body.accion == "update_precio":
        op_sql = "UPDATE vino SET precio_venta = %s WHERE id_vino = %s RETURNING id_vino, nombre, precio_venta;"
        op_params = (body.nuevo_precio, body.id_vino)
        op_display = (
            f"UPDATE vino SET precio_venta = {body.nuevo_precio} "
            f"WHERE id_vino = {body.id_vino} RETURNING id_vino, nombre, precio_venta;"
        )
    else:
        op_sql = "DELETE FROM vino WHERE id_vino = %s RETURNING id_vino, nombre;"
        op_params = (body.id_vino,)
        op_display = f"DELETE FROM vino WHERE id_vino = {body.id_vino} RETURNING id_vino, nombre;"

    sql_display = f"BEGIN;\nSET LOCAL ROLE {body.rol};\n{op_display}\nCOMMIT;"

    try:
        with get_pool().connection() as conn:
            with conn.transaction():
                conn.execute(sql.SQL("SET LOCAL ROLE {}").format(sql.Identifier(body.rol)))
                rows = conn.execute(op_sql, op_params).fetchall()

        return build_response(
            ok=True,
            status_code=200,
            start_time=start,
            sql_executed=sql_display,
            db_message=f"Operación '{body.accion}' permitida para el rol '{body.rol}'.",
            data=rows,
        )
    except psycopg.errors.InsufficientPrivilege as exc:
        return build_response(
            ok=False,
            status_code=403,
            start_time=start,
            sql_executed=sql_display,
            db_message=f"Permiso denegado ({body.rol}): {format_pg_error(exc)}",
            data=None,
        )
    except psycopg.Error as exc:
        return build_response(
            ok=False,
            status_code=409,
            start_time=start,
            sql_executed=sql_display,
            db_message=format_pg_error(exc),
            data=None,
        )


@app.post("/api/reset", response_model=ApiResponse, tags=["Sandbox"])
def reiniciar_sandbox():
    """Ejecuta reset_sandbox() y reconstruye el Visibility Map con VACUUM ANALYZE."""
    start = time.perf_counter()
    reset_query = "CALL reset_sandbox();"
    maintenance_queries = [
        "DISCARD ALL;",
        "VACUUM ANALYZE venta;",
        "VACUUM ANALYZE detalle_venta;",
        "VACUUM ANALYZE venta_pago;",
        "VACUUM ANALYZE vino;",
    ]
    sql_display = "\n".join([reset_query, *maintenance_queries])

    try:
        with get_pool().connection() as conn:
            with conn.transaction():
                conn.execute(reset_query)

        # VACUUM debe ejecutarse fuera de cualquier bloque de transacción
        with psycopg.connect(get_database_url(), autocommit=True) as maint_conn:
            for maint_query in maintenance_queries:
                maint_conn.execute(maint_query)

        return build_response(
            ok=True,
            status_code=200,
            start_time=start,
            sql_executed=sql_display,
            db_message=(
                "Sandbox reiniciado y Visibility Map reconstruido (VACUUM ANALYZE): "
                "ventas de prueba eliminadas, stock del vino 7 en 1 y auditoría truncada."
            ),
            data={"reset": True},
        )
    except psycopg.Error as exc:
        return build_response(
            ok=False,
            status_code=500,
            start_time=start,
            sql_executed=sql_display,
            db_message=format_pg_error(exc),
        )
