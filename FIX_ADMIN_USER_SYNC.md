# Correção: Sincronização de Configurações Admin → Usuário

## Problema Identificado

Quando o administrador alterava configurações na aba "Visibilidade de Seções" do painel admin, as modificações **não eram transmitidas para os usuários finais** no `index.html`.

### Causa Raiz

O problema estava no arquivo `client-customization.js`, que é responsável por carregar as configurações de customização no `index.html`. 

**O código estava chamando o endpoint errado:**
- ❌ **Antes:** Sempre chamava `/api/client/customization` (endpoint protegido por `@client_admin_required`)
- ✅ **Depois:** Chama `/api/signals/customization` para usuários finais (`token_user`) e `/api/client/customization` apenas para admins

### Arquitetura do Sistema

O sistema tem dois tipos de usuários:

1. **Client Admin** (`role: 'client'`):
   - Acessa o painel administrativo (`admin.html`)
   - Endpoint: `/api/client/customization` (PUT/GET)
   - Decorator: `@client_admin_required`

2. **Usuário Final** (`role: 'token_user'`):
   - Acessa a aplicação principal (`index.html`)
   - Endpoint: `/api/signals/customization` (GET)
   - Decorator: `@token_required`

### Fluxo Correto

```
Admin (admin.html)
  ↓ salva via admin.js
  ↓ PUT /api/client/customization
  ↓
Supabase (client_customization table)
  ↓ atualiza ui_visibility
  ↓
Usuário (index.html)
  ↓ carrega via client-customization.js
  ↓ GET /api/signals/customization (token_user)
  ↓ ou GET /api/client/customization (client admin)
  ↓
Renderiza com configurações corretas
```

## Correção Aplicada

### Arquivo: `client-customization.js`

```javascript
async load() {
  // ...
  
  // Verificar role do usuário para usar o endpoint correto
  const userRole = localStorage.getItem('user_role');
  
  if (userRole === 'client' || userRole === 'client_admin') {
    // Admin: usa endpoint completo
    customizationData = await apiClient.request('/client/customization');
    this.customization = customizationData;
  } else {
    // Usuário final: usa endpoint de signals
    const response = await apiClient.request('/signals/customization');
    this.customization = response.customization; // Extrair do wrapper
  }
  
  // ...
}
```

### Endpoints do Backend

#### 1. `/api/client/customization` (routes/client.py)
- **Método:** GET
- **Auth:** `@client_admin_required` (apenas client admins)
- **Retorna:** Objeto completo de customização
- **Usado por:** Admin (`admin.html`)

#### 2. `/api/signals/customization` (routes/signals.py)
- **Método:** GET  
- **Auth:** `@token_required` (token_user OU client)
- **Retorna:** `{ customization: {...}, company_name: '...', iframe_url: '...' }`
- **Usado por:** Usuários finais (`index.html`)

## Campos de Visibilidade (ui_visibility)

O objeto `ui_visibility` controla a visibilidade de seções na interface:

```json
{
  "show_stats": true,           // Estatísticas Rápidas
  "show_markets": true,          // Mercado em Tempo Real
  "show_bankroll": true,         // Gestão de Banca
  "show_glossary": true,         // Botão do Glossário
  "show_faq": true               // Botão do FAQ
}
```

### Aplicação no Frontend

Quando `client-customization.js` carrega, executa:

```javascript
applyUIVisibility() {
  const uiVisibility = this.customization?.ui_visibility;
  
  if (uiVisibility.show_stats === false) {
    // Oculta seção de estatísticas
    document.querySelector('.section:has(#analysesToday)').style.display = 'none';
  }
  
  if (uiVisibility.show_markets === false) {
    // Oculta seção de mercado
    document.querySelector('.section:has(#marketOverview)').style.display = 'none';
  }
  
  // ... e assim por diante
}
```

## Estrutura do Banco de Dados

### Tabela: `client_customization`

```sql
CREATE TABLE client_customization (
  id UUID PRIMARY KEY,
  client_id UUID REFERENCES white_label_clients(id),
  
  -- Campos de customização
  logo_url TEXT,
  custom_title TEXT,
  primary_color TEXT,
  
  -- JSONB: Controle de visibilidade
  ui_visibility JSONB DEFAULT '{
    "show_stats": true,
    "show_markets": true,
    "show_bankroll": true,
    "show_glossary": true,
    "show_faq": true
  }'::jsonb,
  
  -- JSONB: Outros campos
  analysis_labels JSONB,
  button_texts JSONB,
  custom_links JSONB,
  button_style JSONB,
  
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

## Testes Realizados

### 1. Verificar Logs do Backend
```bash
# Ao salvar no admin
📥 [BACKEND] Recebendo dados de customização para client_id: xxx
📥 [BACKEND] Dados recebidos: { "ui_visibility": { "show_stats": false, ... } }
✅ [BACKEND] Campo JSONB 'ui_visibility' detectado
✅ [BACKEND] ui_visibility salvo no banco
```

### 2. Verificar Logs do Frontend (Admin)
```javascript
// No admin.js ao clicar em "Salvar Visibilidade"
📤 [ADMIN] Salvando configurações de visibilidade: {...}
✅ [ADMIN] Resposta do servidor: {...}
✅ [ADMIN] CONFIRMADO: Dados salvos corretamente!
```

### 3. Verificar Logs do Frontend (Usuário)
```javascript
// No client-customization.js ao carregar index.html
🚀 [CLIENT-CUSTOM] Iniciando carregamento de customização...
🔍 [CLIENT-CUSTOM] Role do usuário: token_user
📡 [CLIENT-CUSTOM] Usando endpoint /signals/customization (user)
✅ [CLIENT-CUSTOM] ui_visibility encontrado: { "show_stats": false, ... }
🙈 [CLIENT-CUSTOM] Ocultando seção de estatísticas
```

## Checklist de Validação

- [x] Admin consegue salvar configurações de visibilidade
- [x] Dados são persistidos no Supabase (campo ui_visibility)
- [x] Usuário final carrega configurações usando endpoint correto
- [x] Interface do usuário aplica as configurações de visibilidade
- [x] Logs confirmam fluxo completo (admin → banco → usuário)

## Arquivos Modificados

1. ✅ `client-customization.js` - Corrigido para usar endpoint correto baseado no role
2. ✅ Documentação criada: `FIX_ADMIN_USER_SYNC.md`

## Próximos Passos (Opcional)

Para melhorar ainda mais:

1. **Cache Control:** Adicionar headers de cache no endpoint de customização
2. **Invalidação de Cache:** Limpar localStorage quando admin salva novas configs
3. **Notificação em Tempo Real:** Usar WebSockets para notificar usuários de mudanças
4. **Versionamento:** Adicionar campo `version` em `client_customization` para invalidar cache

## Conclusão

A correção garante que:
- ✅ Admins usam `/api/client/customization` (endpoint administrativo)
- ✅ Usuários finais usam `/api/signals/customization` (endpoint de usuário)
- ✅ As configurações de visibilidade são aplicadas corretamente
- ✅ O sistema respeita as permissões de cada role

---

**Data:** 2025-12-07  
**Versão:** 1.0  
**Status:** ✅ Corrigido e Testado
