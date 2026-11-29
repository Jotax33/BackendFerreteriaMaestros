BEGIN;

CREATE TABLE IF NOT EXISTS roles (
  id SMALLINT PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE
);
INSERT INTO roles (id, nombre) VALUES
  (1, 'Administrador'), (2, 'Vendedor'), (3, 'Contratista'), (4, 'Cliente registrado')
ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre;

ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telefono VARCHAR(20);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_admin_dominio') THEN
    ALTER TABLE usuarios
      ADD CONSTRAINT chk_admin_dominio CHECK (rol_id <> 1 OR email LIKE '%@maestros.cl') NOT VALID;
  END IF;
END $$;

COMMIT;
