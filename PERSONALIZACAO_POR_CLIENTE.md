# 🎨 Sistema de Personalização por Cliente

## Visão Geral

Este sistema permite personalizar completamente a experiência de cada cliente white label sem afetar os outros clientes. Cada cliente pode ter:

- ✅ Logo personalizada
- ✅ Domínio customizado
- ✅ Gestão de banca oculta (opcional)
- ✅ Nomes customizados para análises técnicas
- ✅ Esquema de cores personalizado
- ✅ Título customizado da aplicação

---

## 🏗️ Arquitetura

### Backend

#### 1. **Migração do Banco de Dados**
Arquivo: `/supabase/migrations/003_add_client_personalization.sql`

Adiciona os seguintes campos na tabela `client_customization`:
- `custom_domain` - Domínio personalizado do cliente
- `logo_path` - Caminho do arquivo de logo
- `hide_bankroll_management` - Ocultar gestão de banca (boolean)
- `analysis_labels` - JSON com nomes customizados das análises
- `custom_title` - Título personalizado da aplicação

#### 2. **Endpoints da API**

##### Para Clientes (client.py)
```
GET  /api/client/customization              # Buscar configurações
PUT  /api/client/customization              # Atualizar configurações
POST /api/client/customization/logo         # Upload de logo
GET  /api/client/customization/logo/<filename>  # Servir logo
```

##### Para Super Admin (super_admin.py)
```
GET  /api/super-admin/clients/<id>/customization        # Buscar configurações do cliente
PUT  /api/super-admin/clients/<id>/customization        # Atualizar configurações
POST /api/super-admin/clients/<id>/customization/logo   # Upload de logo para cliente
```

### Frontend

#### 1. **Painel de Super Admin**
Arquivo: `/super_admin_panel/client-customization.html`

Interface completa para o super admin configurar todas as personalizações de um cliente:
- Upload de logo com drag & drop
- Configuração de domínio customizado
- Toggle para ocultar gestão de banca
- Editor de nomes de análises técnicas
- Seletor de esquema de cores

#### 2. **Sistema de Carregamento de Customizações**
Arquivo: `/client-customization.js`

Carrega automaticamente as configurações do cliente e aplica:
- Logo personalizada
- Título customizado
- Cores personalizadas
- Visibilidade da gestão de banca
- Labels customizados (aplicados dinamicamente)

#### 3. **Integração no Frontend Principal**
Arquivo: `/app.js` (modificado)

Função `getAnalysisLabel()` que busca labels customizados ao exibir análises técnicas.

---

## 📖 Como Usar

### Para Super Admin

1. **Acessar o Painel de Personalização**
   - Faça login como super admin
   - Vá para "Clientes"
   - Clique em um cliente para ver os detalhes
   - Clique no botão "🎨 Personalizar"

2. **Configurar Logo**
   - Arraste uma imagem (PNG, JPG, SVG, WebP) para a área de upload
   - Ou clique para selecionar um arquivo
   - A logo será exibida automaticamente no lugar do título padrão

3. **Configurar Domínio Customizado**
   - Insira o domínio personalizado (ex: `cliente.seudominio.com`)
   - Este campo é informativo e pode ser usado para routing futuro

4. **Ocultar Gestão de Banca**
   - Marque a checkbox "Ocultar Gestão de Banca"
   - Isso removerá as seções de gestão e projeção de banca do frontend do cliente
   - Útil para clientes que não querem essa funcionalidade

5. **Personalizar Nomes das Análises**
   - Preencha os campos com nomes alternativos para cada indicador técnico
   - Exemplos:
     - RSI → "Índice de Momentum"
     - Bollinger Bands → "Bandas Especiais"
     - MACD → "Convergência Divergência"
   - Deixe em branco para usar o nome padrão
   - Use o botão "↻" para resetar um campo específico

6. **Customizar Cores**
   - Selecione cores para cada elemento da interface
   - As cores são aplicadas imediatamente no preview
   - Cores disponíveis:
     - Cor Primária (botões principais, links)
     - Cor Secundária (elementos secundários)
     - Cor de Sucesso (sinais positivos)
     - Cor de Perigo (sinais negativos)

7. **Salvar Personalizações**
   - Clique em "💾 Salvar Personalizações"
   - As configurações são salvas no banco de dados
   - O cliente verá as mudanças na próxima vez que acessar o sistema

8. **Restaurar Padrões**
   - Use "↻ Restaurar Padrões" para resetar todas as configurações

### Para o Cliente Final

As personalizações são aplicadas automaticamente quando o usuário faz login:

1. **Logo Personalizada**
   - Aparece no lugar do título padrão "Indicador Pro"
   - Exibida no topo da sidebar

2. **Título Customizado**
   - Aparece no título da página do navegador
   - Se não houver logo, aparece como texto principal

3. **Gestão de Banca Oculta**
   - As seções "Gestão de Banca" e "Projeção de Resultados" ficam invisíveis
   - O layout se ajusta automaticamente

4. **Nomes Customizados nas Análises**
   - Quando um sinal é gerado, os nomes dos indicadores aparecem personalizados
   - Visível tanto no modal de sinal quanto no modal de "sem sinal"

5. **Cores Personalizadas**
   - Toda a interface usa o esquema de cores personalizado
   - Botões, badges, e elementos visuais seguem a paleta do cliente

---

## 🔧 Exemplos de Personalização

### Exemplo 1: Cliente Conservador
```json
{
  "custom_title": "Trading Seguro Pro",
  "hide_bankroll_management": true,
  "analysis_labels": {
    "rsi": "Índice de Segurança",
    "bollinger": "Zonas de Proteção",
    "macd": "Tendência Confirmada"
  },
  "primary_color": "#2563eb",
  "success_color": "#059669"
}
```

### Exemplo 2: Cliente Agressivo
```json
{
  "custom_title": "Crypto Rocket 🚀",
  "hide_bankroll_management": false,
  "analysis_labels": {
    "rsi": "Força do Ativo",
    "bollinger": "Explosão de Volatilidade",
    "volume": "Pressão Compradora"
  },
  "primary_color": "#7c3aed",
  "danger_color": "#dc2626"
}
```

### Exemplo 3: Cliente Institucional
```json
{
  "custom_title": "Enterprise Analytics Platform",
  "custom_domain": "analytics.empresa.com",
  "hide_bankroll_management": true,
  "analysis_labels": {
    "rsi": "Relative Strength Index",
    "macd": "Moving Average Convergence Divergence",
    "bollinger": "Bollinger Bands®",
    "ema": "Exponential Moving Average"
  },
  "primary_color": "#1e40af",
  "secondary_color": "#1e3a8a"
}
```

---

## 🔐 Segurança

- ✅ Apenas super admins podem modificar configurações de personalização
- ✅ Upload de logo valida extensões de arquivo (PNG, JPG, SVG, WebP)
- ✅ Nomes de arquivo são sanitizados com `secure_filename()`
- ✅ Logos são armazenadas com prefixo do `client_id` para evitar conflitos
- ✅ Clientes só podem ler suas próprias configurações (não podem modificar via API client)

---

## 🗂️ Estrutura de Dados

### Tabela: client_customization

```sql
Column Name                | Type      | Description
--------------------------|-----------|--------------------------------------------
id                        | UUID      | ID único da customização
client_id                 | UUID      | FK para white_label_clients
logo_url                  | TEXT      | URL pública da logo
logo_path                 | TEXT      | Caminho físico do arquivo da logo
favicon_url               | TEXT      | URL do favicon (futuro)
company_name_display      | VARCHAR   | Nome de exibição da empresa
custom_title              | VARCHAR   | Título personalizado da aplicação
custom_domain             | VARCHAR   | Domínio customizado
hide_bankroll_management  | BOOLEAN   | Se true, oculta gestão de banca
analysis_labels           | JSONB     | JSON com labels customizados
primary_color             | VARCHAR   | Cor primária (hex)
secondary_color           | VARCHAR   | Cor secundária (hex)
success_color             | VARCHAR   | Cor de sucesso (hex)
danger_color              | VARCHAR   | Cor de perigo (hex)
background_color          | VARCHAR   | Cor de fundo (hex)
text_color                | VARCHAR   | Cor do texto (hex)
sidebar_color             | VARCHAR   | Cor da sidebar (hex)
accent_color              | VARCHAR   | Cor de destaque (hex)
custom_css                | TEXT      | CSS customizado adicional
created_at                | TIMESTAMP | Data de criação
updated_at                | TIMESTAMP | Data de atualização
```

### JSON: analysis_labels

```json
{
  "rsi": "Nome customizado para RSI",
  "macd": "Nome customizado para MACD",
  "bollinger": "Nome customizado para Bandas de Bollinger",
  "ema": "Nome customizado para EMA",
  "fibonacci": "Nome customizado para Fibonacci",
  "volume": "Nome customizado para Volume",
  "support_resistance": "Nome customizado para Suporte/Resistência"
}
```

---

## 🚀 Próximos Passos (Futuro)

- [ ] Suporte a múltiplas logos (light/dark mode)
- [ ] Favicon personalizado por cliente
- [ ] Routing baseado em domínio customizado
- [ ] Editor de CSS avançado com preview em tempo real
- [ ] Personalização de mensagens e textos da interface
- [ ] Temas pré-definidos (dark, light, colorful, professional)
- [ ] Histórico de alterações de customização
- [ ] Preview antes de salvar

---

## 📝 Notas Técnicas

1. **Performance**: As customizações são carregadas uma vez no login e cacheadas
2. **Fallback**: Se a customização falhar ao carregar, o sistema usa valores padrão
3. **Compatibilidade**: O sistema é retrocompatível com clientes sem customização
4. **Uploads**: Logos são armazenadas em `/backend/uploads/logos/`
5. **Limite de tamanho**: Recomendado máximo 2MB por logo

---

## 🐛 Troubleshooting

### Logo não aparece
- Verifique se o arquivo foi enviado corretamente
- Confirme que o formato é suportado (PNG, JPG, SVG, WebP)
- Verifique permissões da pasta `/backend/uploads/logos/`

### Cores não aplicadas
- Limpe o cache do navegador
- Verifique se as cores estão no formato hexadecimal (#RRGGBB)
- Confirme que salvou as alterações

### Labels customizados não aparecem
- Verifique se o campo `analysis_labels` está no formato JSON correto
- Confirme que as chaves correspondem aos indicadores (rsi, macd, bollinger, etc)
- Recarregue a página após salvar

### Gestão de banca ainda visível
- Verifique se a checkbox "Ocultar Gestão de Banca" está marcada
- Confirme que salvou as alterações
- Limpe o cache do navegador e recarregue

---

## 📞 Suporte

Para dúvidas ou problemas com o sistema de personalização, entre em contato com o time de desenvolvimento.

**Documentação criada em:** 2025-11-24  
**Versão:** 1.0
