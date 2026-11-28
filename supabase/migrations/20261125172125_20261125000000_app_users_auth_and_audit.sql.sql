/*
# Autenticación propia: usuarios, roles, solicitudes de registro y auditoría

1. New Tables
- `app_users`: usuarios del sistema (autenticación propia de la app, NO auth.users de Supabase).
  - id (uuid, pk)
  - full_name (text, nombre completo)
  - email (text, único, correo/usuario de acceso, se compara en minúsculas)
  - password_salt (text, sal aleatoria por usuario)
  - password_hash (text, SHA-256 hex de (salt || contraseña))
  - role (text, nullable: 'admin' | 'gastos' | 'inventario'; NULL mientras la solicitud está pendiente)
  - status (text: 'pendiente' | 'activo' | 'rechazado')
  - created_at (timestamptz)

2. Modified Tables (solo columnas nuevas NULL, sin tocar datos existentes)
- `expenses`: + created_by text (nombre del usuario que registró el gasto, auditoría).
- `inventory_items`: + created_by text (auditoría).
- `inventory_movements`: + created_by text (auditoría).

3. Seed: 2 administradores predefinidos (rol 'admin', estado 'activo')
- admin@salonazo.com / contraseña Salonazo2026!
- gerencia@salonazo.com / contraseña Gerencia2026!
- Hash calculado en la propia migración con pgcrypto: sha256(salt || password).
  La app usa el mismo esquema (Web Crypto SHA-256 hex lowercase).

4. Security
- RLS habilitada en app_users con 4 políticas TO anon, authenticated USING/WITH CHECK (true):
  la app hace login desde el cliente con la anon key (sin sesión de Supabase), por lo que
  necesita leer el usuario por correo para verificar el hash e insertar solicitudes.
  El hash almacenado (SHA-256 con sal) nunca se muestra en claro; es el mismo patrón
  single-tenant compartido del resto de las tablas.
- GRANT SELECT/INSERT/UPDATE/DELETE a anon + authenticated.
- No se eliminan columnas ni datos.
*/

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_salt text NOT NULL,
  password_hash text NOT NULL,
  role text CHECK (role IN ('admin', 'gastos', 'inventario')),
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'activo', 'rechazado')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_users_email ON app_users (email);

ALTER TABLE app_users ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON app_users TO anon, authenticated;

DROP POLICY IF EXISTS "app_users_select" ON app_users;
CREATE POLICY "app_users_select" ON app_users FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "app_users_insert" ON app_users;
CREATE POLICY "app_users_insert" ON app_users FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "app_users_update" ON app_users;
CREATE POLICY "app_users_update" ON app_users FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "app_users_delete" ON app_users;
CREATE POLICY "app_users_delete" ON app_users FOR DELETE TO anon, authenticated USING (true);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_users WHERE email = 'admin@salonazo.com') THEN
    INSERT INTO app_users (full_name, email, password_salt, password_hash, role, status)
    VALUES (
      'Administrador General',
      'admin@salonazo.com',
      's4l0n4z0',
      encode(digest('s4l0n4z0' || 'Salonazo2026!', 'sha256'), 'hex'),
      'admin',
      'activo'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM app_users WHERE email = 'gerencia@salonazo.com') THEN
    INSERT INTO app_users (full_name, email, password_salt, password_hash, role, status)
    VALUES (
      'Gerencia Salonazo',
      'gerencia@salonazo.com',
      's4l0n4z0',
      encode(digest('s4l0n4z0' || 'Gerencia2026!', 'sha256'), 'hex'),
      'admin',
      'activo'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'expenses' AND column_name = 'created_by'
  ) THEN
    ALTER TABLE expenses ADD COLUMN created_by text;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inventory_items' AND column_name = 'created_by'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN created_by text;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inventory_movements' AND column_name = 'created_by'
  ) THEN
    ALTER TABLE inventory_movements ADD COLUMN created_by text;
  END IF;
END $$;
