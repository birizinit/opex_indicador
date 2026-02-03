-- Migration: Add Button Style Customization
-- Description: Adiciona campo para personalização do botão de análise de gráficos

-- Adicionar campo button_style na tabela client_customization
ALTER TABLE client_customization 
ADD COLUMN IF NOT EXISTS button_style JSONB DEFAULT '{
  "bgStart": "#FFD700",
  "bgEnd": "#FFA500",
  "textColor": "#000000",
  "shadowColor": "#FFD700",
  "hoverStart": "#FFA500",
  "hoverEnd": "#FFD700",
  "hoverShadow": 50,
  "gradientAngle": 135,
  "borderRadius": 12,
  "height": 48,
  "fontSize": 14,
  "fontWeight": 700
}'::jsonb;

-- Comentário explicativo
COMMENT ON COLUMN client_customization.button_style IS 'Estilo customizado do botão principal de análise: cores, gradientes, dimensões e efeitos hover';

-- Garantir que todos os registros existentes tenham o valor padrão
UPDATE client_customization 
SET button_style = '{
  "bgStart": "#FFD700",
  "bgEnd": "#FFA500",
  "textColor": "#000000",
  "shadowColor": "#FFD700",
  "hoverStart": "#FFA500",
  "hoverEnd": "#FFD700",
  "hoverShadow": 50,
  "gradientAngle": 135,
  "borderRadius": 12,
  "height": 48,
  "fontSize": 14,
  "fontWeight": 700
}'::jsonb
WHERE button_style IS NULL;

-- Criar índice GIN para pesquisa rápida em campos JSONB
CREATE INDEX IF NOT EXISTS idx_button_style ON client_customization USING GIN (button_style);
