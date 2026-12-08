from pydantic import BaseModel, Field
from datetime import date, datetime
from decimal import Decimal
from typing import Optional


class ApuestaCreate(BaseModel):
    nombre_apuesta:      str
    casa_soft:           str
    casa_sharp:          str
    momio_soft:          Decimal = Field(gt=1)
    momio_sharp:         Decimal = Field(gt=1)
    monto_soft:          Decimal = Field(gt=0)
    monto_sharp:         Decimal = Field(gt=0)
    porcentaje_ganancia: Decimal = Field(ge=0)
    ganancia_soft:       Decimal
    ganancia_sharp:      Decimal
    fecha_realizacion:   date
    servicio:            str = "betburger"


class ApuestaUpdate(BaseModel):
    nombre_apuesta:      Optional[str]     = None
    casa_soft:           Optional[str]     = None
    casa_sharp:          Optional[str]     = None
    momio_soft:          Optional[Decimal] = None
    momio_sharp:         Optional[Decimal] = None
    monto_soft:          Optional[Decimal] = None
    monto_sharp:         Optional[Decimal] = None
    porcentaje_ganancia: Optional[Decimal] = None
    ganancia_soft:       Optional[Decimal] = None
    ganancia_sharp:      Optional[Decimal] = None
    fecha_realizacion:   Optional[date]    = None
    resultado:           Optional[str]     = None
    servicio:            Optional[str]     = None


class ResultadoPatch(BaseModel):
    resultado: str  # 'gano_soft' | 'gano_sharp' | 'pendiente'


class ApuestaOut(BaseModel):
    id:                  int
    nombre_apuesta:      str
    casa_soft:           str
    casa_sharp:          str
    momio_soft:          Decimal
    momio_sharp:         Decimal
    monto_soft:          Decimal
    monto_sharp:         Decimal
    porcentaje_ganancia: Decimal
    ganancia_soft:       Decimal
    ganancia_sharp:      Decimal
    fecha_realizacion:   date
    fecha_juego:         Optional[date]    = None
    resultado:           str
    servicio:            str
    balance_tracked:     bool
    created_at:          Optional[datetime] = None
    updated_at:          Optional[datetime] = None

    model_config = {"from_attributes": True}


# -- Casas de apuestas --------------------------------------------------------

class CasaCreate(BaseModel):
    nombre: str
    saldo:  Decimal = Field(ge=0, default=Decimal("0"))


class CasaUpdate(BaseModel):
    nombre: Optional[str]     = None
    saldo:  Optional[Decimal] = None


class CasaOut(BaseModel):
    id:         int
    nombre:     str
    saldo:      Decimal
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}