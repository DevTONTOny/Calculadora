from sqlalchemy import Column, Integer, String, Numeric, Date, DateTime, Boolean, func
from database import Base


class Apuesta(Base):
    __tablename__ = "apuestas"

    id                  = Column(Integer, primary_key=True, index=True)
    nombre_apuesta      = Column(String(255), nullable=False)
    casa_soft           = Column(String(100), nullable=False)
    casa_sharp          = Column(String(100), nullable=False)
    momio_soft          = Column(Numeric(10, 3), nullable=False)
    momio_sharp         = Column(Numeric(10, 3), nullable=False)
    monto_soft          = Column(Numeric(10, 2), nullable=False)
    monto_sharp         = Column(Numeric(10, 2), nullable=False)
    porcentaje_ganancia = Column(Numeric(6, 3),  nullable=False, default=0)
    ganancia_soft       = Column(Numeric(10, 2), nullable=False, default=0)
    ganancia_sharp      = Column(Numeric(10, 2), nullable=False, default=0)
    fecha_realizacion   = Column(Date, nullable=False)
    fecha_juego         = Column(Date, nullable=True)
    resultado           = Column(String(20), nullable=False, default="pendiente")
    servicio            = Column(String(20), nullable=False, default="betburger")
    balance_tracked     = Column(Boolean, nullable=False, default=False)
    created_at          = Column(DateTime, server_default=func.now())
    updated_at          = Column(DateTime, server_default=func.now(), onupdate=func.now())


class CasaApuestas(Base):
    __tablename__ = "casas_apuestas"

    id         = Column(Integer, primary_key=True, index=True)
    nombre     = Column(String(100), nullable=False, unique=True)
    saldo      = Column(Numeric(12, 2), nullable=False, default=0)
    created_at = Column(DateTime, server_default=func.now())

