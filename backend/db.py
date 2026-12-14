import os
import time
from typing import Any

import psycopg
from dotenv import load_dotenv
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

load_dotenv()

_pool: ConnectionPool | None = None


def get_database_url() -> str:
    """Obtiene la URL de conexión desde la variable de entorno DATABASE_URL."""
    url = os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError("Falta configurar la variable de entorno DATABASE_URL.")
    return url


def get_pool() -> ConnectionPool:
    """Devuelve el pool de conexiones (inicialización perezosa compatible con Vercel y Uvicorn)."""
    global _pool
    if _pool is None:
        _pool = ConnectionPool(
            conninfo=get_database_url(),
            min_size=1,
            max_size=5,
            open=True,
            kwargs={"row_factory": dict_row},
        )
    return _pool


def close_pool() -> None:
    """Cierra el pool de conexiones al apagar la aplicación."""
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


def elapsed_ms(start_time: float) -> float:
    """Calcula el tiempo transcurrido en milisegundos redondeado a 2 decimales."""
    return round((time.perf_counter() - start_time) * 1000, 2)


def format_pg_error(exc: psycopg.Error) -> str:
    """Extrae el mensaje nativo más descriptivo de un error de PostgreSQL."""
    if exc.diag and exc.diag.message_primary:
        detail = f" ({exc.diag.message_detail})" if exc.diag.message_detail else ""
        return f"{exc.diag.message_primary}{detail}"
    return str(exc).strip()


def build_response(
    *,
    ok: bool,
    status_code: int,
    start_time: float,
    sql_executed: str,
    db_message: str,
    data: Any = None,
) -> JSONResponse:
    """Construye la respuesta JSON estandarizada con telemetría SQL."""
    payload = {
        "ok": ok,
        "status_code": status_code,
        "execution_time_ms": elapsed_ms(start_time),
        "sql_executed": sql_executed,
        "db_message": db_message,
        "data": data,
    }
    return JSONResponse(status_code=status_code, content=jsonable_encoder(payload))
