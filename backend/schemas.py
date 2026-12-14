from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, Field


class ApiResponse(BaseModel):
    """Formato uniforme de telemetría SQL para la consola del frontend."""

    ok: bool
    status_code: int
    execution_time_ms: float
    sql_executed: str
    db_message: str
    data: Any | None = None


class VentaRequest(BaseModel):
    """Payload para registrar una venta transaccional con bloqueo FOR UPDATE."""

    id_cliente: int = Field(default=1, gt=0, description="ID del cliente comprador")
    id_usuario: int = Field(default=3, gt=0, description="ID del usuario/vendedor que registra")
    id_vino: int = Field(default=7, gt=0, description="ID del vino a vender (7 = vino estrella)")
    cantidad: int = Field(default=1, gt=0, description="Cantidad de botellas a vender")
    precio_unitario: Decimal = Field(
        default=Decimal("25000.00"),
        gt=0,
        description="Precio unitario histórico de la venta",
    )


class RbacTestRequest(BaseModel):
    """Payload para probar permisos RBAC en tiempo real usando SET LOCAL ROLE."""

    rol: Literal["rol_admin", "rol_vendedor", "rol_lectura"] = Field(
        default="rol_vendedor",
        description="Rol de PostgreSQL a asumir temporalmente en la transacción",
    )
    accion: Literal["select_vinos", "update_precio", "delete_vino"] = Field(
        default="update_precio",
        description="Operación SQL a intentar bajo el rol seleccionado",
    )
    id_vino: int = Field(default=7, gt=0, description="ID del vino objetivo de la prueba")
    nuevo_precio: Decimal = Field(
        default=Decimal("32000.00"),
        gt=0,
        description="Nuevo precio a intentar asignar si accion='update_precio'",
    )
