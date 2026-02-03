# 🎨 Sistema de Personalização Completa - White Label

## 📋 Visão Geral

Sistema completo de personalização que permite ao cliente configurar **TODA** a aplicação sem mexer em código. Implementado para o projeto Indicador Pro / Trading Signals.

---

## ✨ Funcionalidades Implementadas

### 1. ⚙️ Configurações Gerais
**Localização:** `admin.html` → Aba "Configurações Gerais"

- **Nome da Aplicação**: Personalize o nome exibido em todas as telas
- **Subtítulo**: Texto secundário/descrição
- **Nome da Empresa**: Informação da empresa (opcional)
- **Texto do Botão Principal**: Personalize o texto do botão "Analisar Gráficos"
- **Disclaimer**: Aviso personalizado nos sinais
- **Links Personalizados**: 
  - Link de suporte
  - Link da comunidade (Telegram, WhatsApp, etc.)
- **Visibilidade de Seções**:
  - Mostrar/ocultar Estatísticas Rápidas
  - Mostrar/ocultar Mercado em Tempo Real
  - Mostrar/ocultar Gestão de Banca

**Onde aparece:**
- Telas de login (admin e usuário)
- Título da página (`<title>`)
- Cabeçalhos do `index.html`
- Botões e textos da interface

---

### 2. 🎨 Logo e Identidade Visual
**Localização:** `admin.html` → Aba "Logo e Identidade"

- **Upload de Logo**: 
  - Formatos: PNG, JPG, SVG, WEBP
  - Tamanho máximo: 2MB
  - Dimensão recomendada: 400x120px
- **Logo por URL**: Carregar de URL externa
- **Upload de Favicon**:
  - Formatos: PNG, ICO, SVG
  - Tamanho máximo: 512KB
  - Dimensão recomendada: 32x32px ou 64x64px
- **Preview em Tempo Real**: Visualize antes de salvar

**Onde aparece:**
- Telas de login (ambas)
- Header do `index.html`
- Favicon do navegador

---

### 3. 💰 Ativos Dinâmicos
**Localização:** `admin.html` → Aba "Ativos"

- **Adicionar Ativos**: Símbolos da Binance (ex: BTCUSDT, ETHUSDT)
- **Validação Automática**: Verifica se o ativo existe na Binance
- **Autocomplete**: Sugestões de ativos populares
- **Remover Ativos**: Remove do painel e do index automaticamente
- **Sincronização Automática**: 
  - Adiciona no admin → aparece no index
  - Remove no admin → desaparece do index
- **Preços em Tempo Real**: Atualização a cada 30 segundos

**Onde aparece:**
- Seção "Mercado em Tempo Real" no `index.html`
- Atualização automática de preços via Binance API

---

### 4. 📊 Análises Técnicas Personalizadas
**Localização:** `admin.html` → Aba "Análises Técnicas"

Renomeie os indicadores técnicos mantendo a funcionalidade:

- **RSI** → Ex: "Índice de Força Relativa"
- **MACD** → Ex: "Convergência de Médias"
- **Bollinger Bands** → Ex: "Bandas BB"
- **EMA** → Ex: "Média Exponencial"
- **Fibonacci** → Ex: "Níveis de Fibo"
- **Volume** → Ex: "Volume de Negociação"
- **Suporte/Resistência** → Ex: "Níveis S/R"
- **Estocástico** → Ex: "Oscilador Estocástico"

**Features:**
- Preview em tempo real
- Resetar para nomes padrão
- Análise técnica continua funcionando normalmente

**Onde aparece:**
- Sinais/análises exibidos no `index.html`
- Modais de análise
- Relatórios

---

### 5. 🎨 Cores e Tema
**Localização:** `admin.html` → Aba "Cores e Tema"

- **6 Temas Predefinidos**: Azul, Roxo, Verde, Laranja, Vermelho, Ciano
- **Personalização Manual** de 8 cores:
  - Cor Primária
  - Cor Secundária
  - Cor de Sucesso (CALL)
  - Cor de Perigo (PUT)
  - Cor de Destaque (Accent)
  - Cor de Fundo Principal
  - Cor de Fundo Secundário
  - Cor de Texto
- **Análise de Contraste**: Verifica acessibilidade (WCAG)
- **Preview Desktop/Mobile**: Visualize em tempo real
- **Resetar para Padrão**

**Onde aparece:**
- Todas as telas da aplicação
- Telas de login
- Painel admin
- Index (usuário final)

---

### 6. 🔐 Tokens de Acesso
**Localização:** `admin.html` → Aba "Tokens de Acesso"

- Gerar tokens para usuários finais
- Definir limite de dispositivos
- Ativar/desativar tokens
- Visualizar status e uso
- Copiar token para área de transferência

---

## 🗄️ Estrutura do Banco de Dados

### Tabela: `client_customization`

```sql
- custom_title VARCHAR(255)           -- Nome da aplicação
- custom_subtitle VARCHAR(255)        -- Subtítulo
- custom_domain VARCHAR(255)          -- Domínio personalizado
- logo_path TEXT                      -- Caminho do logo no servidor
- logo_url TEXT                       -- URL pública do logo
- favicon_url TEXT                    -- URL do favicon
- company_name_display VARCHAR(255)   -- Nome da empresa
- hide_bankroll_management BOOLEAN    -- Ocultar gestão de banca
- analysis_labels JSONB               -- Labels das análises {"rsi": "Índice de Força"}
- button_texts JSONB                  -- Textos dos botões {"generate": "Analisar Agora"}
- custom_links JSONB                  -- Links personalizados {"support": "https://..."}
- ui_visibility JSONB                 -- Visibilidade {"show_stats": true}
- primary_color VARCHAR(20)           -- Cores do tema
- secondary_color VARCHAR(20)
- success_color VARCHAR(20)
- danger_color VARCHAR(20)
- background_color VARCHAR(20)
- text_color VARCHAR(20)
- sidebar_color VARCHAR(20)
- accent_color VARCHAR(20)
- custom_css TEXT                     -- CSS personalizado (avançado)
```

---

## 🔧 Arquivos Criados/Modificados

### Novos Arquivos
1. `/workspace/supabase/migrations/004_complete_customization.sql` - Migration do banco
2. `/workspace/dynamic-assets.js` - Gerenciador de ativos dinâmicos
3. `/workspace/shared/login-customization.js` - Customização das telas de login

### Arquivos Modificados
1. `/workspace/admin.html` - Adicionadas 3 novas abas (Geral, Branding, Análises)
2. `/workspace/admin.css` - Estilos para as novas seções
3. `/workspace/admin.js` - Funcionalidades completas de gerenciamento
4. `/workspace/api-client.js` - Métodos de upload (logo e favicon)
5. `/workspace/backend/routes/client.py` - Endpoints públicos e de upload
6. `/workspace/client-customization.js` - Aplicação de todas as personalizações
7. `/workspace/index.html` - Adicionado script dynamic-assets.js
8. `/workspace/admin/login.html` - Adicionado script de customização
9. `/workspace/user/login.html` - Adicionado script de customização

---

## 🚀 Como Usar

### Para o Cliente (White Label):

1. **Fazer Login**
   ```
   URL: https://seudominio.com/admin/login.html
   Email: cliente@exemplo.com
   Senha: Cliente@123
   ```

2. **Configurar a Aplicação**
   
   **Aba "Configurações Gerais":**
   - Digite o nome da sua aplicação (ex: "TradePro Max")
   - Adicione um subtítulo (ex: "Análise Profissional")
   - Configure textos personalizados
   - Adicione links de suporte/comunidade
   - Escolha o que mostrar/ocultar

   **Aba "Logo e Identidade":**
   - Faça upload do seu logo (PNG, JPG, SVG)
   - Ou cole a URL de uma imagem externa
   - Faça upload do favicon
   - Veja o preview em tempo real

   **Aba "Ativos":**
   - Digite o símbolo do ativo (ex: BTCUSDT)
   - Sistema valida automaticamente
   - Adicione quantos quiser
   - Remove os que não quiser mais

   **Aba "Análises Técnicas":**
   - Renomeie cada indicador
   - Ex: "RSI" → "Índice de Força"
   - Veja preview em tempo real
   - Salve as alterações

   **Aba "Cores e Tema":**
   - Escolha um tema predefinido OU
   - Personalize manualmente cada cor
   - Veja preview desktop/mobile
   - Salve e aplique

3. **Gerar Tokens para Usuários Finais**
   
   **Aba "Tokens de Acesso":**
   - Digite um nome para o token
   - Clique em "Gerar Token"
   - Copie o token gerado
   - Envie para seu usuário final

---

### Para o Usuário Final:

1. **Fazer Login com Token**
   ```
   URL: https://seudominio.com/user/login.html
   Token: tok_xxxxxxxxxxxx (fornecido pelo cliente)
   ```

2. **Usar a Aplicação Personalizada**
   - Verá o logo do cliente
   - Nome personalizado da aplicação
   - Cores customizadas
   - Ativos configurados pelo cliente
   - Análises com nomes personalizados
   - Tudo automaticamente aplicado!

---

## 📡 Endpoints da API

### Públicos (sem autenticação)
```
GET /api/client/customization/default
GET /api/client/customization/public/<client_id>
```

### Autenticados (requerem JWT)
```
GET    /api/client/customization
PUT    /api/client/customization
POST   /api/client/customization/logo
POST   /api/client/customization/favicon
GET    /api/client/customization/logo/<filename>
GET    /api/client/customization/favicon/<filename>
GET    /api/client/assets
POST   /api/client/assets
PUT    /api/client/assets/<asset_id>
DELETE /api/client/assets/<asset_id>
```

---

## 🎯 Fluxo Completo

```
1. Cliente White Label
   ↓ Acessa admin.html
   ↓ Configura nome, logo, cores, ativos, análises
   ↓ Salva no banco (client_customization)
   
2. Sistema
   ↓ Aplica personalizações automaticamente
   ↓ Sincroniza ativos dinamicamente
   ↓ Atualiza preços em tempo real
   
3. Usuário Final
   ↓ Faz login com token
   ↓ Sistema identifica cliente pelo token
   ↓ Puxa personalizações do banco
   ↓ Aplica tudo automaticamente
   ↓ Vê aplicação totalmente personalizada!
```

---

## ⚡ Recursos Técnicos

### Frontend
- JavaScript modular (classes ES6)
- Fetch API para comunicação
- LocalStorage para cache
- Real-time updates
- Responsive design

### Backend
- Flask (Python)
- JWT Authentication
- File upload handling
- Supabase/PostgreSQL
- RESTful API

### Segurança
- Autenticação JWT
- Validação de arquivos (tipo e tamanho)
- Sanitização de inputs
- Endpoints públicos apenas para dados não-sensíveis

---

## 📝 Notas Importantes

1. **Upload de Arquivos**: 
   - Logos são salvos em `/backend/uploads/logos/`
   - Favicons em `/backend/uploads/favicons/`
   - Certifique-se de que essas pastas têm permissões de escrita

2. **Ativos da Binance**:
   - Símbolos devem existir na Binance
   - Validação automática antes de adicionar
   - Formato: BTCUSDT (sem barra)

3. **Performance**:
   - Atualização de preços: 30 segundos
   - Customizações carregadas no login
   - Cache no localStorage

4. **Banco de Dados**:
   - Execute a migration `004_complete_customization.sql` antes de usar
   - Campos JSONB suportam estruturas complexas

---

## 🐛 Troubleshooting

**Problema:** Logo não aparece
- Verifique se o arquivo foi enviado corretamente
- Confira permissões da pasta `/backend/uploads/logos/`
- Veja o console do navegador para erros

**Problema:** Ativos não atualizam
- Verifique conexão com Binance API
- Confira se o símbolo está correto (BTCUSDT, não BTC/USDT)
- Veja logs do backend

**Problema:** Cores não aplicam
- Limpe cache do navegador
- Verifique se salvou as configurações
- Confira console do navegador

---

## ✅ Checklist de Funcionalidades

- [x] Configurações gerais (nome, subtítulo, etc.)
- [x] Upload de logo e favicon
- [x] Logo por URL externa
- [x] Ativos dinâmicos sincronizados
- [x] Preços em tempo real (Binance)
- [x] Renomeação de análises técnicas
- [x] Preview em tempo real
- [x] Temas predefinidos
- [x] Cores personalizadas
- [x] Análise de contraste (WCAG)
- [x] Visibilidade de seções (UI)
- [x] Textos personalizados (botões, disclaimer)
- [x] Links personalizados (suporte, comunidade)
- [x] Personalização nas telas de login
- [x] Favicon personalizado
- [x] Sincronização automática
- [x] Tokens de acesso
- [x] Gestão completa sem código

---

## 🎉 Resultado Final

O cliente agora tem **CONTROLE TOTAL** sobre:
- ✅ Nome e identidade visual
- ✅ Logo e favicon
- ✅ Cores e tema completo
- ✅ Ativos exibidos (sincronizado)
- ✅ Nomes das análises
- ✅ Textos da interface
- ✅ Links e URLs
- ✅ Visibilidade de seções
- ✅ Tokens para usuários finais

**TUDO sem precisar mexer em uma linha de código!** 🚀

---

## 📞 Suporte

Para dúvidas ou problemas:
1. Verifique os logs do backend
2. Veja o console do navegador
3. Confira este README
4. Contate o desenvolvedor

---

**Desenvolvido com ❤️ para White Label Trading System**
