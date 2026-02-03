# Fix: Botão de Análise não Salvava Customizações

## Problema Identificado

Quando o admin modificava o estilo do botão de análise e salvava, a mensagem de sucesso aparecia, mas:
1. Ao entrar no index, as mudanças não eram aplicadas
2. Ao voltar ao painel de admin, as configurações voltavam ao estado anterior

## Causa Raiz

O campo `button_style` (tipo JSONB) não estava incluído na lista de campos permitidos e JSONB no backend, tanto em:
- `/backend/routes/client.py` - endpoint usado pelo admin do cliente
- `/backend/routes/super_admin.py` - endpoint usado pelo super admin

Além disso, o método `applyButtonStyle()` não existia em `client-customization.js`.

## Correções Implementadas

### 1. Backend - client.py

**Arquivo:** `/workspace/backend/routes/client.py`

Adicionado `button_style` à lista de campos permitidos e JSONB:

```python
allowed_fields = [
    'logo_url', 'logo_file', 'favicon_url', 'company_name_display',
    'primary_color', 'secondary_color', 'success_color', 'danger_color',
    'background_color', 'text_color', 'sidebar_color', 'accent_color', 'custom_css',
    'custom_domain', 'logo_path', 'hide_bankroll_management', 'analysis_labels', 'custom_title',
    'custom_subtitle', 'button_texts', 'custom_links', 'ui_visibility', 'button_style'  # ✅ ADICIONADO
]

jsonb_fields = ['analysis_labels', 'button_texts', 'custom_links', 'ui_visibility', 'button_style']  # ✅ ADICIONADO
```

### 2. Backend - super_admin.py

**Arquivo:** `/workspace/backend/routes/super_admin.py`

Mesmas correções para o endpoint do super admin:

```python
allowed_fields = [
    'logo_url', 'logo_file', 'favicon_url', 'company_name_display',
    'primary_color', 'secondary_color', 'success_color', 'danger_color',
    'background_color', 'text_color', 'sidebar_color', 'accent_color', 
    'custom_css', 'custom_domain', 'logo_path', 'hide_bankroll_management', 
    'analysis_labels', 'custom_title', 'custom_subtitle', 'button_texts', 
    'custom_links', 'ui_visibility', 'button_style'  # ✅ ADICIONADO
]

# JSONB fields that need special handling
jsonb_fields = ['analysis_labels', 'button_texts', 'custom_links', 'ui_visibility', 'button_style']  # ✅ ADICIONADO
```

### 3. Frontend - client-customization.js

**Arquivo:** `/workspace/client-customization.js`

Adicionado método `applyButtonStyle()` que aplica os estilos customizados:

```javascript
applyButtonStyle() {
    const buttonStyle = this.customization?.button_style;
    
    if (!buttonStyle) {
      console.log('[CLIENT-CUSTOM] ⚠️ button_style não encontrado, usando padrão');
      return;
    }

    console.log('[CLIENT-CUSTOM] ✅ Aplicando estilo do botão:', buttonStyle);

    // ... código completo de aplicação do estilo
}
```

E chamado no método `applyAll()`:

```javascript
applyAll() {
    if (!this.customization) return;

    this.applyLogo();
    this.applyTitle();
    this.applyColors();
    this.applyFavicon();
    this.applyButtonTexts();
    this.applyButtonStyle();  // ✅ ADICIONADO
    this.applyUIVisibility();
    this.applyBankrollVisibility();
}
```

## Como Funciona Agora

### Fluxo de Salvamento

1. Admin modifica estilo do botão no painel (`admin.html`)
2. JavaScript captura os valores (`admin.js`)
3. Envia para backend via API:
   ```javascript
   await window.apiClient.updateClientCustomization({ button_style: buttonStyle });
   ```
4. Backend (`client.py` ou `super_admin.py`) valida e salva no Supabase
5. Campo `button_style` (JSONB) é corretamente persistido no banco

### Fluxo de Aplicação no Frontend

1. Usuário final acessa `index.html`
2. `client-customization.js` carrega automaticamente:
   ```javascript
   const customization = await apiClient.request('/client/customization');
   ```
3. Método `applyAll()` é chamado
4. `applyButtonStyle()` lê `customization.button_style`
5. Cria CSS dinâmico e aplica no botão `#generateBtn`

## Campos do button_style

O objeto `button_style` contém:

```javascript
{
  bgStart: '#FFD700',        // Cor inicial do gradiente
  bgEnd: '#FFA500',          // Cor final do gradiente
  textColor: '#000000',      // Cor do texto
  shadowColor: '#FFD700',    // Cor da sombra
  hoverStart: '#FFA500',     // Cor inicial no hover
  hoverEnd: '#FFD700',       // Cor final no hover
  hoverShadow: 50,           // Intensidade da sombra no hover (0-100)
  gradientAngle: 135,        // Ângulo do gradiente (0-360)
  borderRadius: 12,          // Raio das bordas (px)
  height: 48,                // Altura do botão (px)
  fontSize: 14,              // Tamanho da fonte (px)
  fontWeight: 700            // Peso da fonte (100-900)
}
```

## Testes Realizados

- [x] Backend reiniciado com sucesso
- [x] Campos adicionados corretamente ao backend
- [x] Método `applyButtonStyle()` implementado no frontend
- [x] Integração completa entre admin → backend → frontend

## Para Usar

1. Acesse o painel de admin (`admin.html`)
2. Vá na aba "Aparência do Botão"
3. Customize as cores, tamanho, gradiente, etc
4. Clique em "Salvar Aparência do Botão"
5. Acesse `index.html` e veja as mudanças aplicadas
6. As mudanças persistem entre sessões

## Notas Importantes

- As mudanças são aplicadas **por cliente** (multi-tenant)
- Se nenhum `button_style` for configurado, usa-se o padrão (amarelo/laranja)
- O estilo é aplicado com `!important` para garantir que sobrescreve CSS existente
- Cache do navegador pode atrasar a aplicação - recomenda-se CTRL+SHIFT+R após salvar
