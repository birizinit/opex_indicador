-- Migration: Add Glossary and FAQ visibility controls
-- Description: Adiciona controles de visibilidade para Glossário e FAQ

-- Atualizar registros existentes para incluir os novos campos show_glossary e show_faq
UPDATE client_customization 
SET ui_visibility = jsonb_set(
  jsonb_set(
    COALESCE(ui_visibility, '{}'::jsonb),
    '{show_glossary}',
    'true'::jsonb,
    true
  ),
  '{show_faq}',
  'true'::jsonb,
  true
)
WHERE 
  ui_visibility IS NULL 
  OR NOT (ui_visibility ? 'show_glossary')
  OR NOT (ui_visibility ? 'show_faq');

-- Comentário explicativo
COMMENT ON COLUMN client_customization.ui_visibility IS 'Controle de visibilidade de seções da UI: {"show_stats": true, "show_markets": true, "show_bankroll": true, "show_glossary": true, "show_faq": true}';
