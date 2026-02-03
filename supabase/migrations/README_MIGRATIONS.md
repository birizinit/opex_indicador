# 📋 Guia de Migrações do Banco de Dados

## ⚠️ Problemas de Schema Encontrados e Corrigidos

### 1. Coluna `token` → `token_value`

**Problema:** Backend esperava `token_value`, mas SQL criava coluna `token`  
**Solução:** Script `002_fix_token_column.sql` renomeia de forma segura  
**Status:** ✅ Corrigido

### 2. Coluna `usage_count` (REMOVIDA)

**Problema:** Código tentava incrementar `usage_count`, mas coluna não existe no schema  
**Solução:** Referências removidas do código (não é necessária, usamos `last_used_at`)  
**Status:** ✅ Corrigido

### 3. Coluna `description` → `action_description`

**Problema:** Log tentava usar campo `description` mas schema tem `action_description`  
**Solução:** Função `log_activity()` corrigida para usar `action_description`  
**Status:** ✅ Corrigido

---

## 📜 Scripts de Migração

### FINAL_SIMPLE.sql
**Quando usar:** Primeira instalação, banco limpo  
**O que faz:** Cria todas as 10 tabelas com schema correto  
**Colunas importantes:**
- `access_tokens.token_value` (não `token`)
- `access_tokens` **NÃO TEM** `usage_count`
- `activity_logs.action_description` (não `description`)

### 002_fix_token_column.sql
**Quando usar:** Se você executou uma versão antiga do SQL que criou coluna `token`  
**O que faz:** Renomeia `token` → `token_value` de forma segura  
**Idempotente:** ✅ Pode executar múltiplas vezes

---

## 🎯 Schema Correto da Tabela `access_tokens`

```sql
CREATE TABLE access_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES white_label_clients(id) ON DELETE CASCADE,
    token_value VARCHAR(64) UNIQUE NOT NULL,  -- ✅ Nome correto
    token_name VARCHAR(255),
    device_limit INTEGER DEFAULT 1,
    current_device_count INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    expires_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,  -- ✅ Rastreamento de uso
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
    -- ❌ NÃO TEM usage_count
);
```

---

## ✅ Checklist Pós-Instalação

1. [ ] Executou `FINAL_SIMPLE.sql` no Supabase SQL Editor
2. [ ] Verificou que coluna é `token_value` (não `token`)
3. [ ] Se migrou de versão antiga, executou `002_fix_token_column.sql`
4. [ ] Criou Super Admin via `/api/auth/setup/init-super-admin`
5. [ ] Testou login de Super Admin
6. [ ] Testou criação de cliente White Label
7. [ ] Testou criação de tokens de acesso
8. [ ] Testou validação de token de End User

---

## 🔧 Comandos Úteis para Debug

### Verificar Schema da Tabela
```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns 
WHERE table_name = 'access_tokens' 
ORDER BY ordinal_position;
```

### Ver Todos os Tokens
```sql
SELECT id, token_name, token_value, is_active, last_used_at 
FROM access_tokens;
```

### Verificar Todas as Tabelas
```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
```

---

**Última Atualização:** Outubro 23, 2025  
**Status do Sistema:** ✅ Schema corrigido e funcional
