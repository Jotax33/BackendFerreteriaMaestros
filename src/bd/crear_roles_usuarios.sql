BEGIN;

CREATE TABLE IF NOT EXISTS roles (
  id SMALLINT PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE
);
INSERT INTO roles (id, nombre) VALUES
  (1, 'Administrador'), (2, 'Vendedor'), (3, 'Contratista'), (4, 'Cliente registrado')
ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE CHECK (email = LOWER(email)),
  telefono VARCHAR(20),
  password_hash VARCHAR(100) NOT NULL,
  rol_id SMALLINT NOT NULL DEFAULT 4 REFERENCES roles(id),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- un administrador solo puede tener correo @maestros.cl
  CONSTRAINT chk_admin_dominio CHECK (rol_id <> 1 OR email LIKE '%@maestros.cl')
);

COMMIT;
