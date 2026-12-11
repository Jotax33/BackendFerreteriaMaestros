BEGIN;

-- Pedidos: estado, dirección, pago
ALTER TABLE compras
  ADD COLUMN IF NOT EXISTS estado VARCHAR(20) NOT NULL DEFAULT 'recibido',
  ADD COLUMN IF NOT EXISTS direccion VARCHAR(200),
  ADD COLUMN IF NOT EXISTS comuna VARCHAR(60),
  ADD COLUMN IF NOT EXISTS forma_pago VARCHAR(20) NOT NULL DEFAULT 'contado',
  ADD COLUMN IF NOT EXISTS pago_pendiente BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE compras
  DROP CONSTRAINT IF EXISTS chk_estado,
  DROP CONSTRAINT IF EXISTS chk_forma_pago,
  DROP CONSTRAINT IF EXISTS chk_despacho_dir;
ALTER TABLE compras
  ADD CONSTRAINT chk_estado CHECK (estado IN
    ('recibido','en_preparacion','despachado','listo_retiro','entregado','cancelado')),
  ADD CONSTRAINT chk_forma_pago CHECK (forma_pago IN ('contado','cuenta_corriente')),
  ADD CONSTRAINT chk_despacho_dir CHECK
    (metodo_envio <> 'despacho' OR (direccion IS NOT NULL AND comuna IS NOT NULL)) NOT VALID;

-- Cuenta corriente
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS cuenta_corriente BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS limite_credito NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (limite_credito >= 0);

-- Categorías como módulo (se mantiene productos.categoria para no romper el front)
CREATE TABLE IF NOT EXISTS categorias (
  id SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL UNIQUE
);
INSERT INTO categorias (nombre) SELECT DISTINCT categoria FROM productos ON CONFLICT DO NOTHING;

-- Destacados y contacto
ALTER TABLE productos ADD COLUMN IF NOT EXISTS destacado BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS mensajes_contacto (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL, email VARCHAR(150) NOT NULL,
  mensaje TEXT NOT NULL, creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMIT;