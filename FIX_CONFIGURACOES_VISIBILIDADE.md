# Fix: Problema com Salvamento das Configurações de Visibilidade

## 🐛 Problema Identificado

Quando o administrador tentava salvar as configurações de visibilidade de seções (como "Mostrar Estatísticas Rápidas", "Mostrar Mercado em Tempo Real", "Mostrar Gestão de Banca"), as alterações não eram persistidas no banco de dados.

## 🔍 Causa Raiz

O problema estava localizado em **dois arquivos backend**:

### 1. `/backend/routes/client.py` (linha 179-184)
### 2. `/backend/routes/super_admin.py` (linha 399-405)

Ambos os arquivos tinham uma lista `allowed_fields` que define **quais campos podem ser atualizados** via API. Esta lista estava **incompleta** e não incluía os campos necessários para salvar as configurações de visibilidade:

**Campos ausentes:**
- `custom_subtitle` - Subtítulo da aplicação
- `button_texts` - Textos personalizados dos botões (JSONB)
- `custom_links` - Links personalizados (JSONB)
- **`ui_visibility`** ⚠️ **CAMPO CRÍTICO** - Controla visibilidade das seções (JSONB)

## ✅ Solução Implementada

Atualizei a lista `allowed_fields` em ambos os arquivos para incluir **todos os campos** da tabela `client_customization`:

```python
allowed_fields = [
    'logo_url', 'logo_file', 'favicon_url', 'company_name_display',
    'primary_color', 'secondary_color', 'success_color', 'danger_color',
    'background_color', 'text_color', 'sidebar_color', 'accent_color', 
    'custom_css', 'custom_domain', 'logo_path', 'hide_bankroll_management', 
    'analysis_labels', 'custom_title', 
    'custom_subtitle',    # ✅ ADICIONADO
    'button_texts',       # ✅ ADICIONADO
    'custom_links',       # ✅ ADICIONADO
    'ui_visibility'       # ✅ ADICIONADO (PRINCIPAL FIX)
]
```

## 🗄️ Estrutura do Banco de Dados

O campo `ui_visibility` é do tipo **JSONB** e armazena:

```json
{
  "show_stats": true,      // Mostrar Estatísticas Rápidas
  "show_markets": true,    // Mostrar Mercado em Tempo Real
  "show_bankroll": true    // Mostrar Gestão de Banca
}
```

## 🧪 Como Testar a Correção

1. **Acesse o painel admin**: `admin.html`
2. **Navegue até**: "Configurações Gerais" → "Visibilidade de Seções"
3. **Desmarque** qualquer checkbox (ex: "Mostrar Estatísticas Rápidas")
4. **Clique em** "💾 Salvar Visibilidade"
5. **Recarregue a página** (F5)
6. **Verifique** se o checkbox permanece desmarcado ✅

## 📋 Arquivos Modificados

- ✅ `/workspace/backend/routes/client.py` - Linha 179-184
- ✅ `/workspace/backend/routes/super_admin.py` - Linha 399-405

## 🔐 Segurança

A solução mantém a segurança porque:
- Apenas clientes autenticados (`@client_admin_required`) podem atualizar
- A validação de tipos é feita pelo Supabase (JSONB schema)
- Os campos são sanitizados antes do update

## 📚 Referência ao Schema

Veja o schema completo em: `/workspace/supabase/migrations/004_complete_customization.sql`

---

**Status**: ✅ **RESOLVIDO**
**Data**: 2025-12-06
**Impacto**: Alto (funcionalidade crítica do painel admin)
