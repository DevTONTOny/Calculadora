from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase

DATABASE_URL = "postgresql+psycopg2://postgres:qwe123@localhost:5432/PugOdds"

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Crea/migra tablas idempotentemente."""
    with engine.connect() as conn:

        # ── Tabla apuestas ──────────────────────────────────────────
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS apuestas (
                id                  SERIAL PRIMARY KEY,
                nombre_apuesta      VARCHAR(255) NOT NULL,
                casa_soft           VARCHAR(100) NOT NULL,
                casa_sharp          VARCHAR(100) NOT NULL,
                momio_soft          DECIMAL(10,3) NOT NULL,
                momio_sharp         DECIMAL(10,3) NOT NULL,
                monto_soft          DECIMAL(10,2) NOT NULL,
                monto_sharp         DECIMAL(10,2) NOT NULL,
                porcentaje_ganancia DECIMAL(6,3)  NOT NULL DEFAULT 0,
                ganancia_soft       DECIMAL(10,2) NOT NULL DEFAULT 0,
                ganancia_sharp      DECIMAL(10,2) NOT NULL DEFAULT 0,
                fecha_realizacion   DATE NOT NULL,
                fecha_juego         DATE,
                resultado           VARCHAR(20)   NOT NULL DEFAULT 'pendiente'
                                    CHECK (resultado IN ('pendiente','gano_soft','gano_sharp')),
                servicio            VARCHAR(20)   NOT NULL DEFAULT 'betburger',
                balance_tracked     BOOLEAN       NOT NULL DEFAULT FALSE,
                created_at          TIMESTAMP DEFAULT NOW(),
                updated_at          TIMESTAMP DEFAULT NOW()
            )
        """))

        # ── Tabla casas_apuestas ────────────────────────────────────
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS casas_apuestas (
                id         SERIAL PRIMARY KEY,
                nombre     VARCHAR(100) NOT NULL UNIQUE,
                saldo      DECIMAL(12,2) NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT NOW()
            )
        """))

        # ── Migraciones idempotentes ────────────────────────────────

        # 1. Columna servicio
        conn.execute(text("""
            DO $$ BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name='apuestas' AND column_name='servicio'
                ) THEN
                    ALTER TABLE apuestas
                    ADD COLUMN servicio VARCHAR(20) NOT NULL DEFAULT 'betburger';
                END IF;
            END $$;
        """))

        # 2. Columna balance_tracked
        conn.execute(text("""
            DO $$ BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name='apuestas' AND column_name='balance_tracked'
                ) THEN
                    ALTER TABLE apuestas
                    ADD COLUMN balance_tracked BOOLEAN NOT NULL DEFAULT FALSE;
                END IF;
            END $$;
        """))

        # 3. Hacer fecha_juego nullable
        conn.execute(text("""
            DO $$ BEGIN
                ALTER TABLE apuestas ALTER COLUMN fecha_juego DROP NOT NULL;
            EXCEPTION WHEN OTHERS THEN
                NULL;
            END $$;
        """))

        # 4. Poblar casas_apuestas con las casas existentes en apuestas
        conn.execute(text("""
            INSERT INTO casas_apuestas (nombre)
            SELECT DISTINCT nombre FROM (
                SELECT casa_soft  AS nombre FROM apuestas
                UNION
                SELECT casa_sharp AS nombre FROM apuestas
            ) t
            WHERE nombre IS NOT NULL AND TRIM(nombre) <> ''
            ON CONFLICT (nombre) DO NOTHING
        """))

        conn.commit()
