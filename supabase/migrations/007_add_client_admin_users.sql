-- ============================================================
-- 007_add_client_admin_users.sql
-- Permite múltiplos usuários admin para o mesmo client_id
-- ============================================================

-- Criar tabela de admins do cliente (múltiplos por cliente)
CREATE TABLE IF NOT EXISTS client_admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES white_label_clients(id) ON DELETE CASCADE,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'client',
    full_name VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_admin_users_email ON client_admin_users(email);
CREATE INDEX IF NOT EXISTS idx_client_admin_users_client_id ON client_admin_users(client_id);

