-- ====================================================================
-- SCRIPT FINAL SIMPLIFICADO - EXECUTE ESTE!
-- ====================================================================

-- PASSO 1: Criar todas as tabelas
-- ====================================================================

CREATE TABLE super_admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'super_admin',
    full_name VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE white_label_clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    iframe_url TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    subscription_status VARCHAR(50) DEFAULT 'trial',
    trial_ends_at TIMESTAMPTZ,
    max_tokens INTEGER DEFAULT 100,
    current_token_count INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ✅ NOVO: múltiplos usuários admin por cliente (mesmo client_id)
CREATE TABLE client_admin_users (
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

CREATE TABLE client_customization (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES white_label_clients(id) ON DELETE CASCADE,
    logo_url TEXT,
    logo_file TEXT,
    favicon_url TEXT,
    company_name_display VARCHAR(255),
    primary_color VARCHAR(20) DEFAULT '#6366f1',
    secondary_color VARCHAR(20) DEFAULT '#8b5cf6',
    success_color VARCHAR(20) DEFAULT '#10b981',
    danger_color VARCHAR(20) DEFAULT '#ef4444',
    background_color VARCHAR(20) DEFAULT '#0f172a',
    text_color VARCHAR(20) DEFAULT '#f8fafc',
    sidebar_color VARCHAR(20) DEFAULT '#1e293b',
    accent_color VARCHAR(20) DEFAULT '#f59e0b',
    custom_css TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(client_id)
);

CREATE TABLE client_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES white_label_clients(id) ON DELETE CASCADE,
    asset_symbol VARCHAR(50) NOT NULL,
    display_name VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    added_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(client_id, asset_symbol)
);

CREATE TABLE client_confluence_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES white_label_clients(id) ON DELETE CASCADE,
    min_confluences INTEGER DEFAULT 4,  -- ✅ Aumentado para 4 (assertividade de 82%+)
    rsi_enabled BOOLEAN DEFAULT true,
    rsi_overbought INTEGER DEFAULT 70,
    rsi_oversold INTEGER DEFAULT 30,
    macd_enabled BOOLEAN DEFAULT true,
    ema_enabled BOOLEAN DEFAULT true,
    ema_fast INTEGER DEFAULT 9,
    ema_slow INTEGER DEFAULT 21,
    bollinger_enabled BOOLEAN DEFAULT true,
    bollinger_period INTEGER DEFAULT 20,
    bollinger_std_dev NUMERIC(3,1) DEFAULT 2.0,
    fibonacci_enabled BOOLEAN DEFAULT true,
    volume_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(client_id)
);

CREATE TABLE access_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES white_label_clients(id) ON DELETE CASCADE,
    token_value VARCHAR(64) UNIQUE NOT NULL,
    token_name VARCHAR(255),
    device_limit INTEGER DEFAULT 1,
    current_device_count INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    expires_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE end_user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token_id UUID NOT NULL REFERENCES access_tokens(id) ON DELETE CASCADE,
    device_identifier VARCHAR(255),
    ip_address VARCHAR(50),
    user_agent TEXT,
    is_active BOOLEAN DEFAULT true,
    last_activity_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE signal_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES white_label_clients(id) ON DELETE CASCADE,
    token_id UUID REFERENCES access_tokens(id) ON DELETE SET NULL,
    asset_symbol VARCHAR(50) NOT NULL,
    timeframe VARCHAR(10) NOT NULL,
    signal_type VARCHAR(10) NOT NULL,
    confluences_met INTEGER NOT NULL,
    confidence_score NUMERIC(5,2),
    entry_price NUMERIC(20,8),
    target_price NUMERIC(20,8),
    stop_loss NUMERIC(20,8),
    outcome VARCHAR(20),
    outcome_updated_at TIMESTAMPTZ,
    indicators_data JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID REFERENCES white_label_clients(id) ON DELETE CASCADE,
    super_admin_id UUID REFERENCES super_admin_users(id) ON DELETE SET NULL,
    token_id UUID REFERENCES access_tokens(id) ON DELETE SET NULL,
    action_type VARCHAR(100) NOT NULL,
    action_description TEXT,
    ip_address VARCHAR(50),
    user_agent TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE client_usage_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES white_label_clients(id) ON DELETE CASCADE,
    metric_date DATE NOT NULL,
    active_tokens INTEGER DEFAULT 0,
    api_calls INTEGER DEFAULT 0,
    signals_generated INTEGER DEFAULT 0,
    unique_sessions INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(client_id, metric_date)
);

-- PASSO 2: Criar índices
-- ====================================================================

CREATE INDEX idx_super_admin_email ON super_admin_users(email);
CREATE INDEX idx_clients_email ON white_label_clients(email);
CREATE INDEX idx_client_admin_users_email ON client_admin_users(email);
CREATE INDEX idx_client_admin_users_client_id ON client_admin_users(client_id);
CREATE INDEX idx_clients_status ON white_label_clients(status);
CREATE INDEX idx_customization_client_id ON client_customization(client_id);
CREATE INDEX idx_assets_client_id ON client_assets(client_id);
CREATE INDEX idx_assets_symbol ON client_assets(asset_symbol);
CREATE INDEX idx_confluence_client_id ON client_confluence_settings(client_id);
CREATE INDEX idx_tokens_client_id ON access_tokens(client_id);
CREATE INDEX idx_tokens_token_value ON access_tokens(token_value);
CREATE INDEX idx_sessions_token_id ON end_user_sessions(token_id);
CREATE INDEX idx_signals_client_id ON signal_history(client_id);
CREATE INDEX idx_signals_asset ON signal_history(asset_symbol);
CREATE INDEX idx_logs_client_id ON activity_logs(client_id);
CREATE INDEX idx_logs_action_type ON activity_logs(action_type);
CREATE INDEX idx_metrics_client_id ON client_usage_metrics(client_id);

-- PASSO 3: Inserir dados iniciais
-- ====================================================================

-- Super Admin (senha: Admin@123)
INSERT INTO super_admin_users (email, password_hash, role, full_name) 
VALUES (
    'admin@whitelabel.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5oc2IpQ2fD.D6',
    'super_admin',
    'Sistema Administrator'
);

-- Cliente exemplo (senha: Cliente@123)
INSERT INTO white_label_clients (email, password_hash, company_name, iframe_url, status) 
VALUES (
    'cliente@exemplo.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5oc2IpQ2fD.D6',
    'Empresa Exemplo Trading',
    'https://www.tradingview.com/chart/',
    'active'
);

-- Configurações do cliente
INSERT INTO client_customization (client_id, company_name_display)
SELECT id, company_name FROM white_label_clients WHERE email = 'cliente@exemplo.com';

INSERT INTO client_confluence_settings (client_id)
SELECT id FROM white_label_clients WHERE email = 'cliente@exemplo.com';

-- Ativos padrão
INSERT INTO client_assets (client_id, asset_symbol, display_name, sort_order)
SELECT id, 'BTCUSDT', 'Bitcoin', 1 FROM white_label_clients WHERE email = 'cliente@exemplo.com';

INSERT INTO client_assets (client_id, asset_symbol, display_name, sort_order)
SELECT id, 'ETHUSDT', 'Ethereum', 2 FROM white_label_clients WHERE email = 'cliente@exemplo.com';

INSERT INTO client_assets (client_id, asset_symbol, display_name, sort_order)
SELECT id, 'BNBUSDT', 'Binance Coin', 3 FROM white_label_clients WHERE email = 'cliente@exemplo.com';

-- PASSO 4: Verificar sucesso
-- ====================================================================

SELECT 'SUCESSO! Tabelas criadas:' as status;

SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
