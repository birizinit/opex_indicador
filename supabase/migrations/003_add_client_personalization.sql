-- Migration: Add Client Personalization Features
-- Description: Adiciona campos para logo, domínio customizado, ocultar gestão de banca e renomear análises

-- Adicionar novos campos na tabela client_customization
ALTER TABLE client_customization 
ADD COLUMN IF NOT EXISTS custom_domain VARCHAR(255),
ADD COLUMN IF NOT EXISTS logo_path TEXT,
ADD COLUMN IF NOT EXISTS hide_bankroll_management BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS analysis_labels JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS custom_title VARCHAR(255);

-- Índice para busca por domínio customizado
CREATE INDEX IF NOT EXISTS idx_customization_domain ON client_customization(custom_domain);

-- Comentários explicativos
COMMENT ON COLUMN client_customization.custom_domain IS 'Domínio personalizado do cliente (ex: cliente.seudominio.com)';
COMMENT ON COLUMN client_customization.logo_path IS 'Caminho do arquivo de logo personalizado';
COMMENT ON COLUMN client_customization.hide_bankroll_management IS 'Se true, oculta a seção de gestão de banca no frontend';
COMMENT ON COLUMN client_customization.analysis_labels IS 'JSON com nomes customizados das análises técnicas (ex: {"rsi": "Índice de Força", "bollinger": "Bandas Personalizadas"})';
COMMENT ON COLUMN client_customization.custom_title IS 'Título personalizado da aplicação para o cliente';

-- Atualizar registros existentes com valores padrão
UPDATE client_customization 
SET analysis_labels = '{}'::jsonb
WHERE analysis_labels IS NULL;
