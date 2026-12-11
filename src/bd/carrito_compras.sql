-- Carrito, compras y productos vistos, guardados en la base de datos.
-- Se ejecuta UNA vez sobre la BD ferreteria (RDS). Es seguro repetirlo: usa IF NOT EXISTS.
-- Requiere que ya existan las tablas usuarios (con columna id) y productos.
BEGIN;

-- Carrito persistente: una fila por usuario y producto.
CREATE TABLE IF NOT EXISTS carrito_item (
  id_usuario   INT         NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  codigo       VARCHAR(30) NOT NULL REFERENCES productos(codigo)
                           ON UPDATE CASCADE ON DELETE CASCADE,
  cantidad     INT         NOT NULL CHECK (cantidad > 0),
  metodo_envio VARCHAR(30) NOT NULL DEFAULT 'retiro'
                           CHECK (metodo_envio IN ('retiro','despacho')),
  PRIMARY KEY (id_usuario, codigo)
);

-- Cabecera de la compra. total = subtotal + iva + envio.
CREATE TABLE IF NOT EXISTS compras (
  id_compra    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_usuario   INT           NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  fecha        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  subtotal     NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  iva          NUMERIC(12,2) NOT NULL CHECK (iva >= 0),
  envio        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (envio >= 0),
  total        NUMERIC(12,2) NOT NULL CHECK (total >= 0),
  metodo_envio VARCHAR(30)   NOT NULL DEFAULT 'retiro',
  CHECK (total = subtotal + iva + envio)
);
CREATE INDEX IF NOT EXISTS idx_compras_usuario ON compras(id_usuario);

-- Líneas de la compra (guarda el precio vigente al momento de comprar).
CREATE TABLE IF NOT EXISTS detalle_compra (
  id_compra       INT           NOT NULL REFERENCES compras(id_compra) ON DELETE CASCADE,
  codigo          VARCHAR(30)   NOT NULL REFERENCES productos(codigo)
                                ON UPDATE CASCADE ON DELETE RESTRICT,
  cantidad        INT           NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario > 0),
  PRIMARY KEY (id_compra, codigo)
);

-- Historial de productos vistos por usuario.
CREATE TABLE IF NOT EXISTS producto_visto (
  id_usuario INT         NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  codigo     VARCHAR(30) NOT NULL REFERENCES productos(codigo)
                         ON UPDATE CASCADE ON DELETE CASCADE,
  visto_en   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id_usuario, codigo)
);

COMMIT;