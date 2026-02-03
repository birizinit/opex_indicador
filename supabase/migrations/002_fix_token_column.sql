-- ====================================================================
-- CORREÇÃO: Renomear coluna 'token' para 'token_value' (SE NECESSÁRIO)
-- ====================================================================
-- Execute este script no SQL Editor do Supabase
-- Seguro para executar múltiplas vezes (idempotente)
-- ====================================================================

DO $$ 
BEGIN
    -- Verificar se a coluna 'token' existe (schema antigo)
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'access_tokens' 
        AND column_name = 'token'
    ) THEN
        -- Renomear a coluna
        ALTER TABLE access_tokens 
        RENAME COLUMN token TO token_value;
        
        RAISE NOTICE 'Coluna renomeada: token → token_value';
    ELSE
        RAISE NOTICE 'Coluna token_value já existe. Nenhuma ação necessária.';
    END IF;
    
    -- Atualizar o índice (sempre)
    DROP INDEX IF EXISTS idx_tokens_token;
    CREATE INDEX IF NOT EXISTS idx_tokens_token_value ON access_tokens(token_value);
    
    RAISE NOTICE 'Índice atualizado/criado: idx_tokens_token_value';
END $$;

-- Verificar schema final
SELECT 
    column_name, 
    data_type,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'access_tokens' 
ORDER BY ordinal_position;
