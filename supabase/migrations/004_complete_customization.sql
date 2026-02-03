-- Migration: Complete Client Customization
-- Description: Adiciona todos os campos necessários para personalização completa

-- Adicionar novos campos na tabela client_customization (se não existirem)
ALTER TABLE client_customization 
ADD COLUMN IF NOT EXISTS custom_title VARCHAR(255),
ADD COLUMN IF NOT EXISTS custom_subtitle VARCHAR(255),
ADD COLUMN IF NOT EXISTS custom_domain VARCHAR(255),
ADD COLUMN IF NOT EXISTS logo_path TEXT,
ADD COLUMN IF NOT EXISTS logo_url TEXT,
ADD COLUMN IF NOT EXISTS favicon_url TEXT,
ADD COLUMN IF NOT EXISTS hide_bankroll_management BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS analysis_labels JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS button_texts JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS custom_links JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS ui_visibility JSONB DEFAULT '{"show_stats": true, "show_markets": true, "show_bankroll": true, "show_glossary": true, "show_faq": true}';

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_customization_domain ON client_customization(custom_domain);
CREATE INDEX IF NOT EXISTS idx_customization_client_id ON client_customization(client_id);

-- Comentários explicativos
COMMENT ON COLUMN client_customization.custom_title IS 'Título personalizado da aplicação (ex: "Indicador Pro")';
COMMENT ON COLUMN client_customization.custom_subtitle IS 'Subtítulo/descrição da aplicação';
COMMENT ON COLUMN client_customization.custom_domain IS 'Domínio personalizado do cliente';
COMMENT ON COLUMN client_customization.logo_path IS 'Caminho do arquivo de logo no servidor';
COMMENT ON COLUMN client_customization.logo_url IS 'URL pública do logo';
COMMENT ON COLUMN client_customization.favicon_url IS 'URL do favicon personalizado';
COMMENT ON COLUMN client_customization.hide_bankroll_management IS 'Oculta seção de gestão de banca';
COMMENT ON COLUMN client_customization.analysis_labels IS 'Labels customizados para análises técnicas {"rsi": "Índice de Força", "bollinger": "Bandas BB"}';
COMMENT ON COLUMN client_customization.button_texts IS 'Textos customizados dos botões {"generate": "Analisar Agora"}';
COMMENT ON COLUMN client_customization.custom_links IS 'Links personalizados {"support": "https://...", "community": "https://..."}';
COMMENT ON COLUMN client_customization.ui_visibility IS 'Controle de visibilidade de seções da UI';

-- Garantir que todos os registros existentes tenham valores padrão
UPDATE client_customization 
SET 
  analysis_labels = COALESCE(analysis_labels, '{}'::jsonb),
  button_texts = COALESCE(button_texts, '{}'::jsonb),
  custom_links = COALESCE(custom_links, '{}'::jsonb),
  ui_visibility = COALESCE(ui_visibility, '{"show_stats": true, "show_markets": true, "show_bankroll": true, "show_glossary": true, "show_faq": true}'::jsonb),
  hide_bankroll_management = COALESCE(hide_bankroll_management, false)
WHERE 
  analysis_labels IS NULL 
  OR button_texts IS NULL 
  OR custom_links IS NULL 
  OR ui_visibility IS NULL;

-- Criar função para buscar customização por token (útil para usuários finais)
CREATE OR REPLACE FUNCTION get_customization_by_token(token_value TEXT)
RETURNS TABLE (
  id UUID,
  client_id UUID,
  custom_title VARCHAR(255),
  custom_subtitle VARCHAR(255),
  logo_url TEXT,
  favicon_url TEXT,
  primary_color VARCHAR(20),
  secondary_color VARCHAR(20),
  success_color VARCHAR(20),
  danger_color VARCHAR(20),
  background_color VARCHAR(20),
  text_color VARCHAR(20),
  sidebar_color VARCHAR(20),
  accent_color VARCHAR(20),
  analysis_labels JSONB,
  button_texts JSONB,
  custom_links JSONB,
  ui_visibility JSONB,
  hide_bankroll_management BOOLEAN,
  company_name_display VARCHAR(255)
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    cc.id,
    cc.client_id,
    cc.custom_title,
    cc.custom_subtitle,
    cc.logo_url,
    cc.favicon_url,
    cc.primary_color,
    cc.secondary_color,
    cc.success_color,
    cc.danger_color,
    cc.background_color,
    cc.text_color,
    cc.sidebar_color,
    cc.accent_color,
    cc.analysis_labels,
    cc.button_texts,
    cc.custom_links,
    cc.ui_visibility,
    cc.hide_bankroll_management,
    cc.company_name_display
  FROM client_customization cc
  INNER JOIN access_tokens at ON cc.client_id = at.client_id
  WHERE at.token_value = token_value
  AND at.is_active = true;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_customization_by_token IS 'Busca customização do cliente baseado no token do usuário final';
