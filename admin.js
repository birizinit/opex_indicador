// Toast notification function (local copy from app.js)
function showToast(message, type = "info") {
  const toast = document.createElement("div")
  toast.className = `toast toast-${type}`
  toast.innerHTML = `
    <div class="toast-content">
      <span class="toast-icon">${type === "success" ? "✓" : type === "error" ? "✕" : type === "warning" ? "⚠" : "ℹ"}</span>
      <span class="toast-message">${message}</span>
    </div>
  `
  
  // Add toast styles if not already present
  if (!document.getElementById('toast-styles')) {
    const style = document.createElement('style')
    style.id = 'toast-styles'
    style.textContent = `
      .toast {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: var(--bg-secondary, #1a1f2e);
        border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
        border-radius: 8px;
        padding: 12px 16px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
        z-index: 10001;
        opacity: 0;
        transform: translateY(20px);
        transition: all 0.3s ease;
      }
      .toast-show {
        opacity: 1;
        transform: translateY(0);
      }
      .toast-content {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .toast-icon {
        font-size: 18px;
      }
      .toast-message {
        font-size: 14px;
        color: var(--text-primary, #f5f5f5);
      }
      .toast-success { border-color: var(--success, #10b981); }
      .toast-success .toast-icon { color: var(--success, #10b981); }
      .toast-error { border-color: var(--danger, #ef4444); }
      .toast-error .toast-icon { color: var(--danger, #ef4444); }
      .toast-warning { border-color: var(--warning, #f59e0b); }
      .toast-warning .toast-icon { color: var(--warning, #f59e0b); }
      .toast-info { border-color: var(--accent, #3b82f6); }
      .toast-info .toast-icon { color: var(--accent, #3b82f6); }
    `
    document.head.appendChild(style)
  }
  
  document.body.appendChild(toast)
  
  setTimeout(() => toast.classList.add("toast-show"), 10)
  
  setTimeout(() => {
    toast.classList.remove("toast-show")
    setTimeout(() => toast.remove(), 300)
  }, 3000)
}

// Verificar se está logado
const accessToken = localStorage.getItem("access_token")
const userRole = localStorage.getItem("user_role")

console.log("Admin.js - Verificando autenticação:", {
  accessToken: accessToken ? "Presente" : "Ausente",
  userRole: userRole,
  userType: localStorage.getItem("user_type")
})

if (!accessToken || (userRole !== "client" && userRole !== "client_admin")) {
  console.log("Redirecionando para login - Token ou role inválido")
  window.location.href = "login.html"
}

// Navegação entre seções
const navItems = document.querySelectorAll(".nav-item")
const sections = document.querySelectorAll(".content-section")

navItems.forEach((item) => {
  item.addEventListener("click", () => {
    const sectionId = item.dataset.section

    navItems.forEach((nav) => nav.classList.remove("active"))
    sections.forEach((section) => section.classList.remove("active"))

    item.classList.add("active")
    document.getElementById(sectionId).classList.add("active")
  })
})

// Logout
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await window.apiClient.logout()
})

// ===== ATIVOS =====
async function loadAssets() {
  try {
    console.log("Carregando ativos...")
    const response = await window.apiClient.getClientAssets()
    console.log("Resposta dos ativos:", response)
    const assets = response.assets || []
    const assetsList = document.getElementById("assetsList")
    const assetCount = document.getElementById("assetCount")

    assetCount.textContent = assets.length

    if (assets.length === 0) {
      assetsList.innerHTML = '<div class="empty-state">Nenhum ativo configurado</div>'
      return
    }

    assetsList.innerHTML = assets
      .map(
        (asset) => `
        <div class="asset-item">
            <span class="asset-name">${asset.asset_symbol}</span>
            <button class="btn-remove" onclick="removeAsset('${asset.id}')">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>
        </div>
    `,
      )
      .join("")
  } catch (error) {
    console.error("[v0] Error loading assets:", error)
    console.error("Detalhes do erro:", error.message, error.stack)
    alert("Erro ao carregar ativos: " + error.message)
  }
}

// Inicializar autocomplete para validação de ativos
let assetAutocomplete = null
if (window.AssetAutocomplete) {
  assetAutocomplete = new window.AssetAutocomplete()
  const assetInput = document.getElementById("newAsset")
  
  // Inicializar autocomplete no input
  assetAutocomplete.initAutocomplete(assetInput, (symbol) => {
    console.log('Ativo selecionado via autocomplete:', symbol)
  })
  
  // Carregar símbolos em background
  assetAutocomplete.loadAllSymbols().then(() => {
    console.log('Símbolos da Binance carregados')
  }).catch(err => {
    console.warn('Erro ao carregar símbolos, usando lista popular:', err)
  })
}

document.getElementById("addAssetBtn").addEventListener("click", async () => {
  const input = document.getElementById("newAsset")
  const asset = input.value.trim().toUpperCase()

  if (!asset) {
    alert("Por favor, digite o símbolo do ativo")
    return
  }

  try {
    // Validar o ativo antes de adicionar
    if (assetAutocomplete) {
      showToast("Validando ativo na Binance...", "info")
      const validation = await assetAutocomplete.validateSymbol(asset)
      
      if (!validation.valid) {
        alert(`❌ Ativo inválido: ${validation.message}\n\nPor favor, escolha um ativo da lista de sugestões.`)
        return
      }
      
      console.log('Ativo validado com sucesso:', validation)
    }
    
    // Adicionar ativo
    await window.apiClient.createClientAsset({ 
      asset_symbol: asset,
      display_name: asset
    })
    input.value = ""
    loadAssets()
    showToast(`✓ Ativo ${asset} adicionado com sucesso!`, "success")
  } catch (error) {
    console.error("[v0] Error adding asset:", error)
    alert("Erro ao adicionar ativo: " + error.message)
  }
})

async function removeAsset(assetId) {
  if (!confirm("Tem certeza que deseja remover este ativo?")) return

  try {
    await window.apiClient.deleteClientAsset(assetId)
    loadAssets()
    alert("Ativo removido com sucesso!")
  } catch (error) {
    console.error("[v0] Error removing asset:", error)
    alert("Erro ao remover ativo")
  }
}

// ===== CONFLUÊNCIAS =====
const confluenceSlider = document.getElementById("confluenceSlider")
const confluenceValue = document.getElementById("confluenceValue")

// Atualizar valor exibido ao mover o slider
confluenceSlider.addEventListener("input", (e) => {
  const value = parseInt(e.target.value)
  confluenceValue.textContent = value
  
  // Mostrar aviso visual se for menos de 3
  if (value < 3) {
    confluenceValue.style.color = 'var(--danger)'
    confluenceValue.style.fontWeight = '700'
  } else if (value === 3) {
    confluenceValue.style.color = 'var(--warning)'
    confluenceValue.style.fontWeight = '700'
  } else {
    confluenceValue.style.color = 'var(--success)'
    confluenceValue.style.fontWeight = '600'
  }
})

async function loadConfluences() {
  try {
    console.log("Carregando configurações de confluência...")
    const settings = await window.apiClient.getConfluenceSettings()
    console.log("Resposta das confluências:", settings)

    // ✅ Garantir mínimo de 3 confluências
    const minConfluences = Math.max(3, settings.min_confluences || 3)
    confluenceSlider.value = minConfluences
    confluenceValue.textContent = minConfluences
    
    // Aplicar cor baseado no valor
    if (minConfluences === 3) {
      confluenceValue.style.color = 'var(--warning)'
    } else {
      confluenceValue.style.color = 'var(--success)'
    }

    // Map backend fields to frontend checkboxes
    const indicatorMap = {
      rsi: settings.rsi_enabled !== false,
      macd: settings.macd_enabled !== false,
      bb: settings.bollinger_enabled !== false,
      ema: settings.ema_enabled !== false,
      stoch: settings.volume_enabled !== false,
    }

    document.querySelectorAll("[data-indicator]").forEach((checkbox) => {
      const indicator = checkbox.dataset.indicator
      checkbox.checked = indicatorMap[indicator] !== false
    })
  } catch (error) {
    console.error("[v0] Error loading confluences:", error)
    console.error("Detalhes do erro:", error.message, error.stack)
    alert("Erro ao carregar configurações de confluência: " + error.message)
  }
}

document.getElementById("saveConfluences").addEventListener("click", async () => {
  try {
    const minConfluences = parseInt(confluenceSlider.value)
    
    // ⚠️ VALIDAÇÃO: Se menos de 3, mostrar aviso DETALHADO e bloquear
    if (minConfluences < 3) {
      showConfluenceWarningModal(minConfluences)
      return // Bloqueia o salvamento
    }
    
    const indicators = {}
    document.querySelectorAll("[data-indicator]").forEach((checkbox) => {
      indicators[checkbox.dataset.indicator] = checkbox.checked
    })

    const updateData = {
      min_confluences: minConfluences,
      rsi_enabled: indicators.rsi !== false,
      macd_enabled: indicators.macd !== false,
      bollinger_enabled: indicators.bb !== false,
      ema_enabled: indicators.ema !== false,
      volume_enabled: indicators.stoch !== false,
    }

    console.log("Enviando configurações de confluências:", updateData)
    const response = await window.apiClient.updateConfluenceSettings(updateData)
    console.log("Resposta ao salvar:", response)
    
    // Feedback visual de sucesso
    const saveBtn = document.getElementById("saveConfluences")
    const originalText = saveBtn.textContent
    saveBtn.textContent = "✓ Salvo com Sucesso!"
    saveBtn.style.background = "#10b981"
    
    setTimeout(() => {
      saveBtn.textContent = originalText
      saveBtn.style.background = ""
    }, 2000)
    
  } catch (error) {
    console.error("[v0] Error saving confluences:", error)
    console.error("Detalhes do erro:", error.message, error.stack)
    alert("Erro ao salvar configurações: " + error.message)
  }
})

// Função para mostrar modal de aviso detalhado
function showConfluenceWarningModal(value) {
  // Criar modal se não existir
  let modal = document.getElementById('confluenceWarningModal')
  
  if (!modal) {
    modal = document.createElement('div')
    modal.id = 'confluenceWarningModal'
    modal.className = 'confluence-warning-modal'
    document.body.appendChild(modal)
  }
  
  // Calcular estatísticas baseado no valor
  const stats = {
    1: { winRate: '40-50%', winsIn10: '4-5', profit: '-40% a -20%', status: 'PREJUÍZO GARANTIDO' },
    2: { winRate: '50-60%', winsIn10: '5-6', profit: '-20% a -5%', status: 'ALTO RISCO DE PREJUÍZO' },
    3: { winRate: '70-75%', winsIn10: '7-8', profit: '+10% a +20%', status: 'MÍNIMO ACEITÁVEL' }
  }
  
  const current = stats[value] || stats[1]
  const recommended = stats[3]
  
  modal.innerHTML = `
    <div class="confluence-warning-content">
      <div class="confluence-warning-header">
        <div class="confluence-warning-icon">⚠️</div>
        <div>
          <h3 class="confluence-warning-title">ATENÇÃO: Assertividade Comprometida!</h3>
          <p style="margin: 0.5rem 0 0 0; color: var(--text-secondary);">
            Configuração de <strong>${value} confluência${value > 1 ? 's' : ''}</strong> pode resultar em prejuízo
          </p>
        </div>
      </div>
      
      <div class="confluence-warning-body">
        <div class="confluence-warning-stats">
          <h4>📉 Impacto da Configuração Atual (${value} confluência${value > 1 ? 's' : ''}):</h4>
          <ul>
            <li><strong>Taxa de Acerto:</strong> ${current.winRate} (${current.winsIn10} acertos em 10 operações)</li>
            <li><strong>Resultado Esperado:</strong> ${current.profit} de lucro/prejuízo</li>
            <li><strong>Status:</strong> <span style="color: var(--danger); font-weight: 700;">${current.status}</span></li>
          </ul>
        </div>
        
        <h4>🎯 Por que menos de 3 confluências é perigoso?</h4>
        <p>Cada confluência representa uma validação técnica importante:</p>
        <ul>
          <li><strong>1 confluência:</strong> Apenas 1 indicador confirma = Sinal fraco e não confiável</li>
          <li><strong>2 confluências:</strong> 2 indicadores = Ainda insuficiente, muitos falsos sinais</li>
          <li><strong>3+ confluências:</strong> 3 ou mais indicadores = Sinal validado, maior confiança</li>
        </ul>
        
        <div class="confluence-warning-comparison">
          <div class="comparison-box comparison-bad">
            <h5>Com ${value} Confluência${value > 1 ? 's' : ''}</h5>
            <div class="big-number">${current.winRate}</div>
            <p>${current.winsIn10} acertos em 10</p>
            <p style="font-weight: 700; color: var(--danger);">${current.profit}</p>
          </div>
          
          <div class="comparison-box comparison-good">
            <h5>Com 3 Confluências (Mínimo)</h5>
            <div class="big-number">${recommended.winRate}</div>
            <p>${recommended.winsIn10} acertos em 10</p>
            <p style="font-weight: 700; color: var(--success);">${recommended.profit}</p>
          </div>
        </div>
        
        <h4>💡 Cada Confluência a Mais/Menos Afeta Assim:</h4>
        <div style="background: rgba(59, 130, 246, 0.1); padding: 1rem; border-radius: 8px; margin: 1rem 0;">
          <ul style="margin: 0;">
            <li><strong>-1 confluência:</strong> -15% a -20% na assertividade (mais erros)</li>
            <li><strong>+1 confluência:</strong> +8% a +12% na assertividade (menos erros)</li>
            <li><strong>De 2 para 3:</strong> +20% de assertividade (de 50% para 70%+)</li>
            <li><strong>De 3 para 4:</strong> +8% de assertividade (de 75% para 83%)</li>
            <li><strong>De 4 para 5:</strong> +5% de assertividade (de 83% para 88%)</li>
          </ul>
        </div>
        
        <div style="background: rgba(239, 68, 68, 0.15); border: 2px solid rgba(239, 68, 68, 0.4); padding: 1rem; border-radius: 8px; margin: 1rem 0;">
          <h4 style="margin-top: 0; color: var(--danger);">⛔ IMPORTANTE:</h4>
          <p style="margin: 0;">
            O sistema <strong>NÃO PERMITE salvar com menos de 3 confluências</strong> para proteger sua banca.
            Use no mínimo <strong>3 confluências</strong> para manter assertividade aceitável (70-75%+).
          </p>
        </div>
        
        <h4>✅ Recomendações:</h4>
        <ul>
          <li><strong>3 confluências:</strong> Equilibrado - Mais sinais (moderada frequência) com 70-75% acertos</li>
          <li><strong>4 confluências:</strong> Bom - Sinais confiáveis com 78-82% acertos (RECOMENDADO)</li>
          <li><strong>5+ confluências:</strong> Ótimo - Sinais raros mas muito confiáveis (85%+ acertos)</li>
        </ul>
      </div>
      
      <div class="confluence-warning-actions">
        <button class="btn-understand" onclick="closeConfluenceWarningModal()">
          Entendi, vou usar no mínimo 3
        </button>
      </div>
    </div>
  `
  
  modal.classList.add('show')
}

function closeConfluenceWarningModal() {
  const modal = document.getElementById('confluenceWarningModal')
  if (modal) {
    modal.classList.remove('show')
  }
  
  // Restaurar slider para 3 (mínimo)
  confluenceSlider.value = 3
  confluenceValue.textContent = '3'
  confluenceValue.style.color = 'var(--warning)'
}

// ===== TEMA =====
const colorInputs = {
  primary: { color: document.getElementById("primaryColor"), text: document.getElementById("primaryColorText") },
  secondary: { color: document.getElementById("secondaryColor"), text: document.getElementById("secondaryColorText") },
  success: { color: document.getElementById("successColor"), text: document.getElementById("successColorText") },
  danger: { color: document.getElementById("dangerColor"), text: document.getElementById("dangerColorText") },
  accent: { color: document.getElementById("accentColor"), text: document.getElementById("accentColorText") },
  bg: { color: document.getElementById("bgColor"), text: document.getElementById("bgColorText") },
  sidebar: { color: document.getElementById("sidebarColor"), text: document.getElementById("sidebarColorText") },
  text: { color: document.getElementById("textColor"), text: document.getElementById("textColorText") },
}

// Temas predefinidos
const presetThemes = {
  default: {
    primary: '#3b82f6',
    secondary: '#2563eb',
    success: '#10b981',
    danger: '#ef4444',
    accent: '#3b82f6',
    bg: '#0f172a',
    sidebar: '#1e293b',
    text: '#f1f5f9'
  },
  purple: {
    primary: '#8b5cf6',
    secondary: '#7c3aed',
    success: '#10b981',
    danger: '#ef4444',
    accent: '#c084fc',
    bg: '#0f172a',
    sidebar: '#1e293b',
    text: '#f1f5f9'
  },
  green: {
    primary: '#10b981',
    secondary: '#059669',
    success: '#22c55e',
    danger: '#ef4444',
    accent: '#34d399',
    bg: '#0f172a',
    sidebar: '#1e293b',
    text: '#f1f5f9'
  },
  orange: {
    primary: '#f97316',
    secondary: '#ea580c',
    success: '#10b981',
    danger: '#ef4444',
    accent: '#fb923c',
    bg: '#0f172a',
    sidebar: '#1e293b',
    text: '#f1f5f9'
  },
  red: {
    primary: '#dc2626',
    secondary: '#b91c1c',
    success: '#10b981',
    danger: '#f87171',
    accent: '#ef4444',
    bg: '#0f172a',
    sidebar: '#1e293b',
    text: '#f1f5f9'
  },
  cyan: {
    primary: '#06b6d4',
    secondary: '#0891b2',
    success: '#10b981',
    danger: '#ef4444',
    accent: '#22d3ee',
    bg: '#0f172a',
    sidebar: '#1e293b',
    text: '#f1f5f9'
  }
}

// Aplicar tema predefinido
document.querySelectorAll('.preset-theme').forEach(btn => {
  btn.addEventListener('click', () => {
    const themeName = btn.dataset.theme
    const theme = presetThemes[themeName]
    
    if (theme) {
      colorInputs.primary.color.value = colorInputs.primary.text.value = theme.primary
      colorInputs.secondary.color.value = colorInputs.secondary.text.value = theme.secondary
      colorInputs.success.color.value = colorInputs.success.text.value = theme.success
      colorInputs.danger.color.value = colorInputs.danger.text.value = theme.danger
      colorInputs.accent.color.value = colorInputs.accent.text.value = theme.accent
      colorInputs.bg.color.value = colorInputs.bg.text.value = theme.bg
      colorInputs.sidebar.color.value = colorInputs.sidebar.text.value = theme.sidebar
      colorInputs.text.color.value = colorInputs.text.text.value = theme.text
      
      updatePreview()
      checkAllContrasts()
      showToast(`Tema ${btn.textContent.trim()} aplicado!`, 'success')
    }
  })
})

// Função para calcular contraste (WCAG)
function getContrastRatio(color1, color2) {
  const getLuminance = (color) => {
    const rgb = parseInt(color.slice(1), 16)
    const r = (rgb >> 16) & 0xff
    const g = (rgb >> 8) & 0xff
    const b = (rgb >> 0) & 0xff
    
    const [rs, gs, bs] = [r, g, b].map(c => {
      c = c / 255
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    })
    
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
  }
  
  const l1 = getLuminance(color1)
  const l2 = getLuminance(color2)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  
  return (lighter + 0.05) / (darker + 0.05)
}

// Atualizar informação de contraste
function updateContrastInfo(colorKey, bgColor = null) {
  const color = colorInputs[colorKey].color.value
  const background = bgColor || colorInputs.bg.color.value
  const ratio = getContrastRatio(color, background)
  const contrastEl = document.getElementById(`${colorKey}Contrast`)
  
  if (!contrastEl) return
  
  let status = ''
  let className = ''
  
  if (ratio >= 7) {
    status = `✅ Excelente (${ratio.toFixed(2)}:1)`
    className = 'contrast-excellent'
  } else if (ratio >= 4.5) {
    status = `✓ Bom (${ratio.toFixed(2)}:1)`
    className = 'contrast-good'
  } else if (ratio >= 3) {
    status = `⚠ Aceitável (${ratio.toFixed(2)}:1)`
    className = 'contrast-warning'
  } else {
    status = `❌ Ruim (${ratio.toFixed(2)}:1)`
    className = 'contrast-poor'
  }
  
  contrastEl.textContent = status
  contrastEl.className = `contrast-info ${className}`
}

// Verificar todos os contrastes
function checkAllContrasts() {
  updateContrastInfo('primary')
  updateContrastInfo('secondary')
  updateContrastInfo('success')
  updateContrastInfo('danger')
  updateContrastInfo('accent')
}

// Sincronizar color picker com text input
Object.entries(colorInputs).forEach(([key, { color, text }]) => {
  color.addEventListener("input", (e) => {
    text.value = e.target.value
    updatePreview()
    if (['primary', 'secondary', 'success', 'danger', 'accent'].includes(key)) {
      updateContrastInfo(key)
    }
  })

  text.addEventListener("input", (e) => {
    if (/^#[0-9A-F]{6}$/i.test(e.target.value)) {
      color.value = e.target.value
      updatePreview()
      if (['primary', 'secondary', 'success', 'danger', 'accent'].includes(key)) {
        updateContrastInfo(key)
      }
    }
  })
})

// Toggle entre preview desktop e mobile
document.querySelectorAll('.preview-toggle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode
    
    // Atualizar botões ativos
    document.querySelectorAll('.preview-toggle-btn').forEach(b => b.classList.remove('active'))
    btn.classList.add('active')
    
    // Atualizar preview
    const preview = document.getElementById('themePreview')
    if (mode === 'mobile') {
      preview.classList.add('mobile-preview')
      preview.classList.remove('desktop-preview')
    } else {
      preview.classList.add('desktop-preview')
      preview.classList.remove('mobile-preview')
    }
  })
})

function updatePreview() {
  const preview = document.getElementById("themePreview")
  
  // Aplicar cores no preview
  preview.style.setProperty("--preview-primary", colorInputs.primary.color.value)
  preview.style.setProperty("--preview-secondary", colorInputs.secondary.color.value)
  preview.style.setProperty("--preview-success", colorInputs.success.color.value)
  preview.style.setProperty("--preview-danger", colorInputs.danger.color.value)
  preview.style.setProperty("--preview-accent", colorInputs.accent.color.value)
  preview.style.setProperty("--preview-bg", colorInputs.bg.color.value)
  preview.style.setProperty("--preview-sidebar", colorInputs.sidebar.color.value)
  preview.style.setProperty("--preview-text", colorInputs.text.color.value)
}

async function loadTheme() {
  try {
    console.log("Carregando customização do cliente...")
    const customization = await window.apiClient.getClientCustomization()
    console.log("Resposta da customização:", customization)

    // Carregar cores corretamente da tabela client_customization
    if (customization.primary_color) {
      colorInputs.primary.color.value = colorInputs.primary.text.value = customization.primary_color
    }
    if (customization.secondary_color) {
      colorInputs.secondary.color.value = colorInputs.secondary.text.value = customization.secondary_color
    }
    if (customization.success_color) {
      colorInputs.success.color.value = colorInputs.success.text.value = customization.success_color
    }
    if (customization.danger_color) {
      colorInputs.danger.color.value = colorInputs.danger.text.value = customization.danger_color
    }
    if (customization.accent_color) {
      colorInputs.accent.color.value = colorInputs.accent.text.value = customization.accent_color
    }
    if (customization.background_color) {
      colorInputs.bg.color.value = colorInputs.bg.text.value = customization.background_color
    }
    if (customization.sidebar_color) {
      colorInputs.sidebar.color.value = colorInputs.sidebar.text.value = customization.sidebar_color
    }
    if (customization.text_color) {
      colorInputs.text.color.value = colorInputs.text.text.value = customization.text_color
    }

    updatePreview()
    checkAllContrasts()
  } catch (error) {
    console.error("[v0] Error loading theme:", error)
    console.error("Detalhes do erro:", error.message, error.stack)
    showToast("Erro ao carregar tema: " + error.message, "error")
  }
}

document.getElementById("saveTheme").addEventListener("click", async () => {
  try {
    const theme = {
      primary_color: colorInputs.primary.color.value,
      secondary_color: colorInputs.secondary.color.value,
      success_color: colorInputs.success.color.value,
      danger_color: colorInputs.danger.color.value,
      accent_color: colorInputs.accent.color.value,
      background_color: colorInputs.bg.color.value,
      sidebar_color: colorInputs.sidebar.color.value,
      text_color: colorInputs.text.color.value,
    }

    console.log("Salvando tema:", theme)
    await window.apiClient.updateClientCustomization(theme)
    
    // Aplicar tema imediatamente na página atual
    if (window.themeManager) {
      console.log("Aplicando tema imediatamente...")
      window.themeManager.applyTheme(theme)
      // Atualizar localStorage para que o tema seja aplicado em outras páginas
      localStorage.setItem('client_customization', JSON.stringify(theme))
    }
    
    // Feedback visual de sucesso
    const saveBtn = document.getElementById("saveTheme")
    const originalText = saveBtn.textContent
    saveBtn.textContent = "✓ Salvo e Aplicado!"
    saveBtn.style.background = "#10b981"
    
    setTimeout(() => {
      saveBtn.textContent = originalText
      saveBtn.style.background = ""
    }, 2000)
    
    showToast("Tema salvo e aplicado com sucesso! As cores já estão visíveis.", "success")
  } catch (error) {
    console.error("[v0] Error saving theme:", error)
    showToast("Erro ao salvar tema: " + (error.message || "Erro desconhecido"), "error")
  }
})

document.getElementById("resetTheme").addEventListener("click", () => {
  const defaultTheme = presetThemes.default
  
  colorInputs.primary.color.value = colorInputs.primary.text.value = defaultTheme.primary
  colorInputs.secondary.color.value = colorInputs.secondary.text.value = defaultTheme.secondary
  colorInputs.success.color.value = colorInputs.success.text.value = defaultTheme.success
  colorInputs.danger.color.value = colorInputs.danger.text.value = defaultTheme.danger
  colorInputs.accent.color.value = colorInputs.accent.text.value = defaultTheme.accent
  colorInputs.bg.color.value = colorInputs.bg.text.value = defaultTheme.bg
  colorInputs.sidebar.color.value = colorInputs.sidebar.text.value = defaultTheme.sidebar
  colorInputs.text.color.value = colorInputs.text.text.value = defaultTheme.text
  
  updatePreview()
  checkAllContrasts()
  showToast("Tema resetado para o padrão!", "info")
})

// ===== TOKENS =====
async function loadTokens() {
  try {
    console.log("Carregando tokens...")
    const response = await window.apiClient.getClientTokens()
    console.log("Resposta dos tokens:", response)
    const tokens = response.tokens || []
    const tokensList = document.getElementById("tokensList")
    const tokenCount = document.getElementById("tokenCount")

    tokenCount.textContent = tokens.length

    if (tokens.length === 0) {
      tokensList.innerHTML = '<div class="empty-state">Nenhum token gerado ainda</div>'
      return
    }

    tokensList.innerHTML = tokens
      .map(
        (token) => `
        <div class="token-item">
            <div class="token-info">
                <div class="token-name">${token.token_name || "Token"}</div>
                <div class="token-value">${token.token_value || token.token || "N/A"}</div>
                <div style="font-size:11px;color:var(--text-secondary);margin-top:4px;">
                  Status: ${token.is_active ? "✓ Ativo" : "✕ Inativo"} | 
                  Dispositivos: ${token.current_device_count}/${token.device_limit} | 
                  Criado: ${new Date(token.created_at).toLocaleDateString("pt-BR")}
                </div>
            </div>
            <div class="token-actions">
                <button class="btn-copy" onclick="copyToken('${token.token_value || token.token}')">Copiar</button>
                <button class="btn-delete" onclick="deleteToken('${token.id}')">Excluir</button>
            </div>
        </div>
    `,
      )
      .join("")
  } catch (error) {
    console.error("[v0] Error loading tokens:", error)
    console.error("Detalhes do erro:", error.message, error.stack)
    alert("Erro ao carregar tokens: " + error.message)
  }
}

document.getElementById("generateTokenBtn").addEventListener("click", async () => {
  const input = document.getElementById("tokenName")
  const name = input.value.trim()

  if (!name) {
    alert("Por favor, insira um nome para o token")
    return
  }

  try {
    await window.apiClient.createClientToken({ token_name: name })
    input.value = ""
    loadTokens()
    alert("Token criado com sucesso!")
  } catch (error) {
    console.error("[v0] Error creating token:", error)
    alert(`Erro ao criar token: ${error.message}`)
  }
})

function copyToken(token) {
  navigator.clipboard.writeText(token).then(() => {
    alert("Token copiado para a área de transferência!")
  })
}

async function deleteToken(tokenId) {
  if (!confirm("Tem certeza que deseja excluir este token?")) return

  try {
    await window.apiClient.deleteClientToken(tokenId)
    loadTokens()
    alert("Token excluído com sucesso!")
  } catch (error) {
    console.error("[v0] Error deleting token:", error)
    alert("Erro ao excluir token")
  }
}

// ===== CONFIGURAÇÕES GERAIS =====
async function loadGeneralSettings() {
  try {
    console.log("Carregando configurações gerais...")
    const customization = await window.apiClient.getClientCustomization()
    console.log("Customização carregada:", customization)
    
    // Preencher campos de informações da aplicação
    if (customization.custom_title) {
      document.getElementById("appTitle").value = customization.custom_title
    }
    if (customization.custom_subtitle) {
      document.getElementById("appSubtitle").value = customization.custom_subtitle
    }
    if (customization.company_name_display) {
      document.getElementById("companyName").value = customization.company_name_display
    }
    
    // Preencher textos personalizados
    const buttonTexts = customization.button_texts || {}
    if (buttonTexts.generate) {
      document.getElementById("buttonGenerate").value = buttonTexts.generate
    }
    if (buttonTexts.disclaimer) {
      document.getElementById("disclaimerText").value = buttonTexts.disclaimer
    }
    
    // Preencher links personalizados
    const customLinks = customization.custom_links || {}
    if (customLinks.support) {
      document.getElementById("supportLink").value = customLinks.support
    }
    if (customLinks.community) {
      document.getElementById("communityLink").value = customLinks.community
    }
    
    // Configurações de visibilidade
    const uiVisibility = customization.ui_visibility || { 
      show_stats: true, 
      show_markets: true, 
      show_bankroll: true,
      show_glossary: true,
      show_faq: true
    }
    
    console.log("📥 [ADMIN] Carregando configurações de visibilidade:", uiVisibility)
    
    document.getElementById("showStats").checked = uiVisibility.show_stats !== false
    document.getElementById("showMarkets").checked = uiVisibility.show_markets !== false
    document.getElementById("showBankroll").checked = uiVisibility.show_bankroll !== false
    document.getElementById("showGlossary").checked = uiVisibility.show_glossary !== false
    document.getElementById("showFaq").checked = uiVisibility.show_faq !== false
    
    console.log("✅ [ADMIN] Checkboxes configurados:")
    console.log("   showStats:", document.getElementById("showStats").checked)
    console.log("   showMarkets:", document.getElementById("showMarkets").checked)
    console.log("   showBankroll:", document.getElementById("showBankroll").checked)
    console.log("   showGlossary:", document.getElementById("showGlossary").checked)
    console.log("   showFaq:", document.getElementById("showFaq").checked)
    
  } catch (error) {
    console.error("Erro ao carregar configurações gerais:", error)
    showToast("Erro ao carregar configurações: " + error.message, "error")
  }
}

// Salvar configurações gerais
document.getElementById("saveGeneralSettings").addEventListener("click", async () => {
  try {
    const data = {
      custom_title: document.getElementById("appTitle").value.trim(),
      custom_subtitle: document.getElementById("appSubtitle").value.trim(),
      company_name_display: document.getElementById("companyName").value.trim()
    }
    
    console.log("Salvando configurações gerais:", data)
    await window.apiClient.updateClientCustomization(data)
    
    showToast("✓ Configurações gerais salvas com sucesso!", "success")
  } catch (error) {
    console.error("Erro ao salvar configurações gerais:", error)
    showToast("Erro ao salvar: " + error.message, "error")
  }
})

// Salvar textos personalizados
document.getElementById("saveButtonTexts").addEventListener("click", async () => {
  try {
    const buttonTexts = {
      generate: document.getElementById("buttonGenerate").value.trim(),
      disclaimer: document.getElementById("disclaimerText").value.trim()
    }
    
    const data = { button_texts: buttonTexts }
    
    console.log("Salvando textos personalizados:", data)
    await window.apiClient.updateClientCustomization(data)
    
    showToast("✓ Textos personalizados salvos!", "success")
  } catch (error) {
    console.error("Erro ao salvar textos:", error)
    showToast("Erro ao salvar: " + error.message, "error")
  }
})

// Salvar links personalizados
document.getElementById("saveCustomLinks").addEventListener("click", async () => {
  try {
    const customLinks = {
      support: document.getElementById("supportLink").value.trim(),
      community: document.getElementById("communityLink").value.trim()
    }
    
    const data = { custom_links: customLinks }
    
    console.log("Salvando links personalizados:", data)
    await window.apiClient.updateClientCustomization(data)
    
    showToast("✓ Links personalizados salvos!", "success")
  } catch (error) {
    console.error("Erro ao salvar links:", error)
    showToast("Erro ao salvar: " + error.message, "error")
  }
})

// Salvar configurações de visibilidade
document.getElementById("saveVisibility").addEventListener("click", async () => {
  try {
    const uiVisibility = {
      show_stats: document.getElementById("showStats").checked,
      show_markets: document.getElementById("showMarkets").checked,
      show_bankroll: document.getElementById("showBankroll").checked,
      show_glossary: document.getElementById("showGlossary").checked,
      show_faq: document.getElementById("showFaq").checked
    }
    
    const data = { ui_visibility: uiVisibility }
    
    console.log("📤 [ADMIN] Salvando configurações de visibilidade:", data)
    console.log("📤 [ADMIN] ui_visibility object:", JSON.stringify(uiVisibility, null, 2))
    
    const response = await window.apiClient.updateClientCustomization(data)
    
    console.log("✅ [ADMIN] Resposta do servidor:", response)
    console.log("✅ [ADMIN] ui_visibility salvo:", response.ui_visibility)
    
    // Limpar cache do localStorage para forçar reload
    console.log("🗑️ [ADMIN] Limpando cache de customização...")
    localStorage.removeItem('client_customization')
    
    // Atualizar localStorage com novos dados
    if (response.ui_visibility) {
      const existingCustomization = JSON.parse(localStorage.getItem('client_customization') || '{}')
      existingCustomization.ui_visibility = response.ui_visibility
      localStorage.setItem('client_customization', JSON.stringify(existingCustomization))
      console.log("✅ [ADMIN] localStorage atualizado com nova visibilidade")
    }
    
    // Verificar se foi salvo corretamente recarregando os dados
    setTimeout(async () => {
      const verifyData = await window.apiClient.getClientCustomization()
      console.log("🔍 [ADMIN] Verificação - dados carregados:", verifyData.ui_visibility)
      
      if (JSON.stringify(verifyData.ui_visibility) === JSON.stringify(uiVisibility)) {
        console.log("✅ [ADMIN] CONFIRMADO: Dados salvos corretamente!")
      } else {
        console.error("❌ [ADMIN] ERRO: Dados não correspondem após salvamento!")
        console.error("   Enviado:", uiVisibility)
        console.error("   Recebido:", verifyData.ui_visibility)
      }
    }, 500)
    
    showToast("✓ Configurações de visibilidade salvas!", "success")
  } catch (error) {
    console.error("❌ [ADMIN] Erro ao salvar visibilidade:", error)
    showToast("Erro ao salvar: " + error.message, "error")
  }
})

// ===== LOGO E IDENTIDADE VISUAL =====
async function loadBrandingSettings() {
  try {
    console.log("Carregando configurações de branding...")
    const customization = await window.apiClient.getClientCustomization()
    
    // Carregar logo atual
    if (customization.logo_url) {
      document.getElementById("currentLogo").src = customization.logo_url
      document.getElementById("removeLogoBtn").style.display = "inline-block"
    }
    
    // Carregar favicon atual
    if (customization.favicon_url) {
      document.getElementById("currentFavicon").src = customization.favicon_url
    }
    
    // Preencher campo de URL do logo
    if (customization.logo_url) {
      document.getElementById("logoUrl").value = customization.logo_url
    }
    
  } catch (error) {
    console.error("Erro ao carregar configurações de branding:", error)
    showToast("Erro ao carregar logo: " + error.message, "error")
  }
}

// Upload de logo
document.getElementById("uploadLogoBtn").addEventListener("click", () => {
  document.getElementById("logoFile").click()
})

document.getElementById("logoFile").addEventListener("change", async (e) => {
  const file = e.target.files[0]
  if (!file) return
  
  // Validar tamanho (2MB)
  if (file.size > 2 * 1024 * 1024) {
    showToast("Arquivo muito grande! Máximo: 2MB", "error")
    return
  }
  
  // Validar tipo
  const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp']
  if (!validTypes.includes(file.type)) {
    showToast("Formato inválido! Use PNG, JPG, SVG ou WEBP", "error")
    return
  }
  
  try {
    showToast("Fazendo upload do logo...", "info")
    
    // Criar FormData para enviar arquivo
    const formData = new FormData()
    formData.append('logo', file)
    
    // Enviar para o backend
    const response = await window.apiClient.uploadLogo(formData)
    
    // Atualizar preview
    document.getElementById("currentLogo").src = response.logo_url
    document.getElementById("removeLogoBtn").style.display = "inline-block"
    
    showToast("✓ Logo enviado com sucesso!", "success")
    
  } catch (error) {
    console.error("Erro ao fazer upload do logo:", error)
    showToast("Erro ao enviar logo: " + error.message, "error")
  }
})

// Carregar logo de URL externa
document.getElementById("loadLogoFromUrl").addEventListener("click", async () => {
  const url = document.getElementById("logoUrl").value.trim()
  
  if (!url) {
    showToast("Digite uma URL válida", "warning")
    return
  }
  
  try {
    // Testar se a URL é válida
    const img = new Image()
    img.onload = async () => {
      // URL válida, salvar
      const data = { logo_url: url }
      await window.apiClient.updateClientCustomization(data)
      
      document.getElementById("currentLogo").src = url
      document.getElementById("removeLogoBtn").style.display = "inline-block"
      
      showToast("✓ Logo carregado da URL!", "success")
    }
    img.onerror = () => {
      showToast("URL inválida ou imagem não acessível", "error")
    }
    img.src = url
    
  } catch (error) {
    console.error("Erro ao carregar logo da URL:", error)
    showToast("Erro: " + error.message, "error")
  }
})

// Remover logo
document.getElementById("removeLogoBtn").addEventListener("click", async () => {
  if (!confirm("Deseja remover o logo personalizado?")) return
  
  try {
    const data = { logo_url: null, logo_path: null }
    await window.apiClient.updateClientCustomization(data)
    
    document.getElementById("currentLogo").src = "https://lovely-heliotrope-90c026.netlify.app/logo-vision.png"
    document.getElementById("removeLogoBtn").style.display = "none"
    document.getElementById("logoUrl").value = ""
    
    showToast("✓ Logo removido!", "success")
    
  } catch (error) {
    console.error("Erro ao remover logo:", error)
    showToast("Erro: " + error.message, "error")
  }
})

// Salvar logo (se foi feito upload ou configurado por URL)
document.getElementById("saveLogo").addEventListener("click", async () => {
  showToast("✓ Logo já está salvo automaticamente!", "success")
})

// Upload de favicon
document.getElementById("uploadFaviconBtn").addEventListener("click", () => {
  document.getElementById("faviconFile").click()
})

document.getElementById("faviconFile").addEventListener("change", async (e) => {
  const file = e.target.files[0]
  if (!file) return
  
  // Validar tamanho (512KB)
  if (file.size > 512 * 1024) {
    showToast("Arquivo muito grande! Máximo: 512KB", "error")
    return
  }
  
  try {
    showToast("Fazendo upload do favicon...", "info")
    
    const formData = new FormData()
    formData.append('favicon', file)
    
    const response = await window.apiClient.uploadFavicon(formData)
    
    document.getElementById("currentFavicon").src = response.favicon_url
    
    showToast("✓ Favicon enviado com sucesso!", "success")
    
  } catch (error) {
    console.error("Erro ao fazer upload do favicon:", error)
    showToast("Erro ao enviar favicon: " + error.message, "error")
  }
})

// Salvar favicon
document.getElementById("saveFavicon").addEventListener("click", async () => {
  showToast("✓ Favicon já está salvo automaticamente!", "success")
})

// ===== ANÁLISES TÉCNICAS =====
async function loadAnalysisLabels() {
  try {
    console.log("Carregando labels de análises...")
    const customization = await window.apiClient.getClientCustomization()
    const analysisLabels = customization.analysis_labels || {}
    
    // Preencher inputs com labels personalizados
    const inputs = {
      rsi: document.getElementById("labelRsi"),
      macd: document.getElementById("labelMacd"),
      bollinger: document.getElementById("labelBollinger"),
      ema: document.getElementById("labelEma"),
      fibonacci: document.getElementById("labelFibonacci"),
      volume: document.getElementById("labelVolume"),
      support_resistance: document.getElementById("labelSupportResistance"),
      stochastic: document.getElementById("labelStochastic")
    }
    
    Object.keys(inputs).forEach(key => {
      if (analysisLabels[key]) {
        inputs[key].value = analysisLabels[key]
      }
    })
    
    // Atualizar preview
    updateAnalysisPreview(analysisLabels)
    
  } catch (error) {
    console.error("Erro ao carregar labels de análises:", error)
    showToast("Erro ao carregar nomes das análises: " + error.message, "error")
  }
}

// Atualizar preview das análises
function updateAnalysisPreview(labels) {
  const defaultLabels = {
    rsi: 'RSI (Índice de Força Relativa)',
    macd: 'MACD',
    bollinger: 'Bandas de Bollinger',
    ema: 'Média Móvel Exponencial',
    fibonacci: 'Retração de Fibonacci',
    volume: 'Volume',
    support_resistance: 'Suporte e Resistência',
    stochastic: 'Estocástico'
  }
  
  const icons = {
    rsi: '📈',
    macd: '📊',
    bollinger: '〰️',
    ema: '📉',
    fibonacci: '🔢',
    volume: '📦',
    support_resistance: '🎯',
    stochastic: '🌊'
  }
  
  const previewList = document.getElementById("analysisPreviewList")
  previewList.innerHTML = Object.keys(defaultLabels).map(key => {
    const name = labels[key] || defaultLabels[key]
    return `
      <div class="preview-analysis-item">
        <span class="icon">${icons[key]}</span>
        <span class="name">${name}</span>
      </div>
    `
  }).join('')
}

// Atualizar preview em tempo real enquanto digita
document.querySelectorAll('[data-key]').forEach(input => {
  input.addEventListener('input', () => {
    const labels = {}
    document.querySelectorAll('[data-key]').forEach(inp => {
      const key = inp.dataset.key
      if (inp.value.trim()) {
        labels[key] = inp.value.trim()
      }
    })
    updateAnalysisPreview(labels)
  })
})

// Salvar labels de análises
document.getElementById("saveAnalysisLabels").addEventListener("click", async () => {
  try {
    const labels = {}
    
    document.querySelectorAll('[data-key]').forEach(input => {
      const key = input.dataset.key
      const value = input.value.trim()
      if (value) {
        labels[key] = value
      }
    })
    
    const data = { analysis_labels: labels }
    
    console.log("Salvando labels de análises:", data)
    await window.apiClient.updateClientCustomization(data)
    
    showToast("✓ Nomes das análises salvos com sucesso!", "success")
    
  } catch (error) {
    console.error("Erro ao salvar labels de análises:", error)
    showToast("Erro ao salvar: " + error.message, "error")
  }
})

// Resetar labels para padrão
document.getElementById("resetAnalysisLabels").addEventListener("click", () => {
  if (!confirm("Deseja restaurar todos os nomes para o padrão?")) return
  
  document.getElementById("labelRsi").value = ""
  document.getElementById("labelMacd").value = ""
  document.getElementById("labelBollinger").value = ""
  document.getElementById("labelEma").value = ""
  document.getElementById("labelFibonacci").value = ""
  document.getElementById("labelVolume").value = ""
  document.getElementById("labelSupportResistance").value = ""
  document.getElementById("labelStochastic").value = ""
  
  updateAnalysisPreview({})
  
  showToast("✓ Nomes restaurados para o padrão!", "info")
})

// Inicializar tudo
loadAssets()
loadConfluences()
loadTheme()
loadTokens()
loadGeneralSettings()
loadBrandingSettings()
loadAnalysisLabels()

// ============================================
// BUTTON STYLE CUSTOMIZATION
// ============================================

// Default button style
const defaultButtonStyle = {
  bgStart: '#3b82f6',
  bgEnd: '#2563eb',
  textColor: '#FFFFFF',
  shadowColor: '#3b82f6',
  hoverStart: '#2563eb',
  hoverEnd: '#3b82f6',
  hoverShadow: 50,
  gradientAngle: 135,
  borderRadius: 12,
  height: 48,
  fontSize: 14,
  fontWeight: 700
};

// Load button style from server
async function loadButtonStyle() {
  try {
    const customization = await window.apiClient.getClientCustomization();
    const buttonStyle = customization.button_style || defaultButtonStyle;
    
    // Set color pickers
    document.getElementById('buttonBgStart').value = buttonStyle.bgStart || defaultButtonStyle.bgStart;
    document.getElementById('buttonBgStartText').value = buttonStyle.bgStart || defaultButtonStyle.bgStart;
    
    document.getElementById('buttonBgEnd').value = buttonStyle.bgEnd || defaultButtonStyle.bgEnd;
    document.getElementById('buttonBgEndText').value = buttonStyle.bgEnd || defaultButtonStyle.bgEnd;
    
    document.getElementById('buttonTextColor').value = buttonStyle.textColor || defaultButtonStyle.textColor;
    document.getElementById('buttonTextColorText').value = buttonStyle.textColor || defaultButtonStyle.textColor;
    
    document.getElementById('buttonShadowColor').value = buttonStyle.shadowColor || defaultButtonStyle.shadowColor;
    document.getElementById('buttonShadowColorText').value = buttonStyle.shadowColor || defaultButtonStyle.shadowColor;
    
    document.getElementById('buttonHoverStart').value = buttonStyle.hoverStart || defaultButtonStyle.hoverStart;
    document.getElementById('buttonHoverStartText').value = buttonStyle.hoverStart || defaultButtonStyle.hoverStart;
    
    document.getElementById('buttonHoverEnd').value = buttonStyle.hoverEnd || defaultButtonStyle.hoverEnd;
    document.getElementById('buttonHoverEndText').value = buttonStyle.hoverEnd || defaultButtonStyle.hoverEnd;
    
    // Set sliders
    document.getElementById('buttonHoverShadow').value = buttonStyle.hoverShadow || defaultButtonStyle.hoverShadow;
    document.getElementById('buttonHoverShadowValue').textContent = (buttonStyle.hoverShadow || defaultButtonStyle.hoverShadow) + '%';
    
    document.getElementById('buttonGradientAngle').value = buttonStyle.gradientAngle || defaultButtonStyle.gradientAngle;
    document.getElementById('buttonGradientAngleValue').textContent = (buttonStyle.gradientAngle || defaultButtonStyle.gradientAngle) + '°';
    
    document.getElementById('buttonBorderRadius').value = buttonStyle.borderRadius || defaultButtonStyle.borderRadius;
    document.getElementById('buttonBorderRadiusValue').textContent = (buttonStyle.borderRadius || defaultButtonStyle.borderRadius) + 'px';
    
    document.getElementById('buttonHeight').value = buttonStyle.height || defaultButtonStyle.height;
    document.getElementById('buttonHeightValue').textContent = (buttonStyle.height || defaultButtonStyle.height) + 'px';
    
    document.getElementById('buttonFontSize').value = buttonStyle.fontSize || defaultButtonStyle.fontSize;
    document.getElementById('buttonFontSizeValue').textContent = (buttonStyle.fontSize || defaultButtonStyle.fontSize) + 'px';
    
    document.getElementById('buttonFontWeight').value = buttonStyle.fontWeight || defaultButtonStyle.fontWeight;
    
    // Update preview
    updateButtonPreview();
  } catch (error) {
    console.error('Error loading button style:', error);
  }
}

// Update button preview
function updateButtonPreview() {
  const preview = document.getElementById('buttonPreview');
  
  const bgStart = document.getElementById('buttonBgStart').value;
  const bgEnd = document.getElementById('buttonBgEnd').value;
  const textColor = document.getElementById('buttonTextColor').value;
  const shadowColor = document.getElementById('buttonShadowColor').value;
  const hoverStart = document.getElementById('buttonHoverStart').value;
  const hoverEnd = document.getElementById('buttonHoverEnd').value;
  const hoverShadow = document.getElementById('buttonHoverShadow').value;
  const gradientAngle = document.getElementById('buttonGradientAngle').value;
  const borderRadius = document.getElementById('buttonBorderRadius').value;
  const height = document.getElementById('buttonHeight').value;
  const fontSize = document.getElementById('buttonFontSize').value;
  const fontWeight = document.getElementById('buttonFontWeight').value;
  
  // Apply styles
  preview.style.background = `linear-gradient(${gradientAngle}deg, ${bgStart} 0%, ${bgEnd} 100%)`;
  preview.style.color = textColor;
  preview.style.boxShadow = `0 4px 15px ${shadowColor}4D`; // 4D = 30% opacity
  preview.style.borderRadius = `${borderRadius}px`;
  preview.style.height = `${height}px`;
  preview.style.fontSize = `${fontSize}px`;
  preview.style.fontWeight = fontWeight;
  
  // Store hover styles in data attributes
  preview.dataset.hoverStart = hoverStart;
  preview.dataset.hoverEnd = hoverEnd;
  preview.dataset.hoverShadow = hoverShadow;
  preview.dataset.shadowColor = shadowColor;
  preview.dataset.gradientAngle = gradientAngle;
}

// Apply hover effect
document.getElementById('buttonPreview').addEventListener('mouseenter', function() {
  const hoverStart = this.dataset.hoverStart;
  const hoverEnd = this.dataset.hoverEnd;
  const hoverShadow = this.dataset.hoverShadow;
  const shadowColor = this.dataset.shadowColor;
  const gradientAngle = this.dataset.gradientAngle;
  
  this.style.background = `linear-gradient(${gradientAngle}deg, ${hoverStart} 0%, ${hoverEnd} 100%)`;
  
  // Calculate shadow intensity
  const shadowOpacity = Math.round((hoverShadow / 100) * 255).toString(16).padStart(2, '0');
  this.style.boxShadow = `0 6px 25px ${shadowColor}${shadowOpacity}`;
});

document.getElementById('buttonPreview').addEventListener('mouseleave', function() {
  updateButtonPreview();
});

// Sync color pickers with text inputs
function setupColorSync(colorId, textId) {
  const colorInput = document.getElementById(colorId);
  const textInput = document.getElementById(textId);
  
  colorInput.addEventListener('input', () => {
    textInput.value = colorInput.value;
    updateButtonPreview();
  });
  
  textInput.addEventListener('input', () => {
    if (/^#[0-9A-F]{6}$/i.test(textInput.value)) {
      colorInput.value = textInput.value;
      updateButtonPreview();
    }
  });
}

setupColorSync('buttonBgStart', 'buttonBgStartText');
setupColorSync('buttonBgEnd', 'buttonBgEndText');
setupColorSync('buttonTextColor', 'buttonTextColorText');
setupColorSync('buttonShadowColor', 'buttonShadowColorText');
setupColorSync('buttonHoverStart', 'buttonHoverStartText');
setupColorSync('buttonHoverEnd', 'buttonHoverEndText');

// Sync sliders
function setupSlider(sliderId, valueId, suffix = '') {
  const slider = document.getElementById(sliderId);
  const valueDisplay = document.getElementById(valueId);
  
  slider.addEventListener('input', () => {
    valueDisplay.textContent = slider.value + suffix;
    updateButtonPreview();
  });
}

setupSlider('buttonHoverShadow', 'buttonHoverShadowValue', '%');
setupSlider('buttonGradientAngle', 'buttonGradientAngleValue', '°');
setupSlider('buttonBorderRadius', 'buttonBorderRadiusValue', 'px');
setupSlider('buttonHeight', 'buttonHeightValue', 'px');
setupSlider('buttonFontSize', 'buttonFontSizeValue', 'px');

// Font weight change
document.getElementById('buttonFontWeight').addEventListener('change', updateButtonPreview);

// Save button style
document.getElementById('saveButtonStyle').addEventListener('click', async () => {
  try {
    const buttonStyle = {
      bgStart: document.getElementById('buttonBgStart').value,
      bgEnd: document.getElementById('buttonBgEnd').value,
      textColor: document.getElementById('buttonTextColor').value,
      shadowColor: document.getElementById('buttonShadowColor').value,
      hoverStart: document.getElementById('buttonHoverStart').value,
      hoverEnd: document.getElementById('buttonHoverEnd').value,
      hoverShadow: parseInt(document.getElementById('buttonHoverShadow').value),
      gradientAngle: parseInt(document.getElementById('buttonGradientAngle').value),
      borderRadius: parseInt(document.getElementById('buttonBorderRadius').value),
      height: parseInt(document.getElementById('buttonHeight').value),
      fontSize: parseInt(document.getElementById('buttonFontSize').value),
      fontWeight: parseInt(document.getElementById('buttonFontWeight').value)
    };
    
    await window.apiClient.updateClientCustomization({ button_style: buttonStyle });
    showToast('✓ Estilo do botão salvo com sucesso!', 'success');
  } catch (error) {
    console.error('Error saving button style:', error);
    showToast('Erro ao salvar estilo do botão: ' + error.message, 'error');
  }
});

// Reset button style
document.getElementById('resetButtonStyle').addEventListener('click', () => {
  if (!confirm('Deseja restaurar o estilo padrão do botão?')) return;
  
  document.getElementById('buttonBgStart').value = defaultButtonStyle.bgStart;
  document.getElementById('buttonBgStartText').value = defaultButtonStyle.bgStart;
  document.getElementById('buttonBgEnd').value = defaultButtonStyle.bgEnd;
  document.getElementById('buttonBgEndText').value = defaultButtonStyle.bgEnd;
  document.getElementById('buttonTextColor').value = defaultButtonStyle.textColor;
  document.getElementById('buttonTextColorText').value = defaultButtonStyle.textColor;
  document.getElementById('buttonShadowColor').value = defaultButtonStyle.shadowColor;
  document.getElementById('buttonShadowColorText').value = defaultButtonStyle.shadowColor;
  document.getElementById('buttonHoverStart').value = defaultButtonStyle.hoverStart;
  document.getElementById('buttonHoverStartText').value = defaultButtonStyle.hoverStart;
  document.getElementById('buttonHoverEnd').value = defaultButtonStyle.hoverEnd;
  document.getElementById('buttonHoverEndText').value = defaultButtonStyle.hoverEnd;
  document.getElementById('buttonHoverShadow').value = defaultButtonStyle.hoverShadow;
  document.getElementById('buttonHoverShadowValue').textContent = defaultButtonStyle.hoverShadow + '%';
  document.getElementById('buttonGradientAngle').value = defaultButtonStyle.gradientAngle;
  document.getElementById('buttonGradientAngleValue').textContent = defaultButtonStyle.gradientAngle + '°';
  document.getElementById('buttonBorderRadius').value = defaultButtonStyle.borderRadius;
  document.getElementById('buttonBorderRadiusValue').textContent = defaultButtonStyle.borderRadius + 'px';
  document.getElementById('buttonHeight').value = defaultButtonStyle.height;
  document.getElementById('buttonHeightValue').textContent = defaultButtonStyle.height + 'px';
  document.getElementById('buttonFontSize').value = defaultButtonStyle.fontSize;
  document.getElementById('buttonFontSizeValue').textContent = defaultButtonStyle.fontSize + 'px';
  document.getElementById('buttonFontWeight').value = defaultButtonStyle.fontWeight;
  
  updateButtonPreview();
  showToast('✓ Estilo restaurado para o padrão!', 'info');
});

// Button style presets
const buttonPresets = {
  default: {
    bgStart: '#3b82f6', bgEnd: '#2563eb', textColor: '#FFFFFF', shadowColor: '#3b82f6',
    hoverStart: '#2563eb', hoverEnd: '#3b82f6'
  },
  blue: {
    bgStart: '#3b82f6', bgEnd: '#2563eb', textColor: '#FFFFFF', shadowColor: '#3b82f6',
    hoverStart: '#2563eb', hoverEnd: '#3b82f6'
  },
  green: {
    bgStart: '#10b981', bgEnd: '#059669', textColor: '#FFFFFF', shadowColor: '#10b981',
    hoverStart: '#059669', hoverEnd: '#10b981'
  },
  purple: {
    bgStart: '#8b5cf6', bgEnd: '#7c3aed', textColor: '#FFFFFF', shadowColor: '#8b5cf6',
    hoverStart: '#7c3aed', hoverEnd: '#8b5cf6'
  },
  red: {
    bgStart: '#ef4444', bgEnd: '#dc2626', textColor: '#FFFFFF', shadowColor: '#ef4444',
    hoverStart: '#dc2626', hoverEnd: '#ef4444'
  },
  orange: {
    bgStart: '#f97316', bgEnd: '#ea580c', textColor: '#FFFFFF', shadowColor: '#f97316',
    hoverStart: '#ea580c', hoverEnd: '#f97316'
  }
};

document.querySelectorAll('[data-button-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.buttonPreset;
    const style = buttonPresets[preset];
    
    if (style) {
      document.getElementById('buttonBgStart').value = style.bgStart;
      document.getElementById('buttonBgStartText').value = style.bgStart;
      document.getElementById('buttonBgEnd').value = style.bgEnd;
      document.getElementById('buttonBgEndText').value = style.bgEnd;
      document.getElementById('buttonTextColor').value = style.textColor;
      document.getElementById('buttonTextColorText').value = style.textColor;
      document.getElementById('buttonShadowColor').value = style.shadowColor;
      document.getElementById('buttonShadowColorText').value = style.shadowColor;
      document.getElementById('buttonHoverStart').value = style.hoverStart;
      document.getElementById('buttonHoverStartText').value = style.hoverStart;
      document.getElementById('buttonHoverEnd').value = style.hoverEnd;
      document.getElementById('buttonHoverEndText').value = style.hoverEnd;
      
      updateButtonPreview();
      showToast(`✓ Tema "${preset}" aplicado!`, 'info');
    }
  });
});

// Load button style on initialization
loadButtonStyle();
