;(() => {
  // State
  const state = {
    bankroll: 1000,
    totalOps: 6,
    expectedWins: 4,
    payout: 1.9,
    stakeMode: "percent",
    stakeValue: 1,
    operations: [],
    projectedBalance: 0,
    projectedReturn: 0,
    allowedLosses: 0,
    winRate: 0,
    realProfit: 0,
    isLoading: false,
    loadingInterval: null,
    loadingMessages: [], // Será preenchido dinamicamente por perfil
    loadingMessagesByProfile: {
      conservador: [
        "🛡️ Perfil Conservador ativado...",
        "🔍 Buscando 5+ confluências para maior segurança...",
        "📊 Analisando todos os ativos com rigor máximo...",
        "⏱️ Validando padrões de alta confiabilidade...",
        "🎯 Filtrando apenas as melhores oportunidades...",
        "✨ Aguarde, estamos sendo criteriosos...",
        "🔒 Priorizando segurança sobre velocidade...",
      ],
      moderado: [
        "⚖️ Perfil Moderado ativado...",
        "🔍 Analisando ativos com equilíbrio...",
        "📊 Buscando 3+ confluências...",
        "🎯 Detectando padrões confiáveis...",
        "⚡ Validando sinais de qualidade...",
        "✨ Balanceando velocidade e precisão...",
      ],
      agressivo: [
        "⚡ Perfil Arrojado ativado...",
        "🚀 Buscando oportunidades rápidas...",
        "📊 Analisando ativos com 2+ confluências...",
        "🎯 Priorizando velocidade...",
        "⚡ Detectando sinais rapidamente...",
        "✨ Finalizando análise express...",
      ]
    },
    signalData: null,
    sidebarCollapsed: false,
  }

  // Helpers
  const $ = (s) => document.querySelector(s)
  const fmtCurrency = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "USD" })
  
  // Formatar símbolo do ativo para exibição (ex: BTCUSDT -> BTC/USDT)
  function formatAssetSymbol(symbol) {
    if (!symbol) return symbol
    
    // Se já estiver no formato correto (contém /), retornar como está
    if (symbol.includes('/')) {
      return symbol
    }
    
    const sym = symbol.toUpperCase()
    
    // Pares conhecidos de moedas base (comuns)
    const basePairs = ['USDT', 'USD', 'BUSD', 'USDC', 'EUR', 'BTC', 'ETH', 'BNB']
    
    // Tentar encontrar o par
    for (const pair of basePairs) {
      if (sym.endsWith(pair)) {
        const base = sym.slice(0, -pair.length)
        if (base.length > 0) {
          return `${base}/${pair}`
        }
      }
    }
    
    // Se não encontrar padrão conhecido, tentar dividir no meio (heurística)
    if (sym.length >= 6) {
      const mid = Math.floor(sym.length / 2)
      return `${sym.slice(0, mid)}/${sym.slice(mid)}`
    }
    
    // Fallback: retornar símbolo original
    return sym
  }

  function formatTimeHHMM(value) {
    if (!value) return ""
    const dt = new Date(value)
    if (Number.isNaN(dt.getTime())) return ""
    return dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
  }

  function formatSignalTypeShort(signalType) {
    const s = String(signalType || "").trim().toLowerCase()
    if (["comprar", "compra", "call", "buy", "long"].includes(s)) return "COMPRA"
    if (["venda", "vender", "put", "sell", "short"].includes(s)) return "VENDA"
    return String(signalType || "").trim().toUpperCase()
  }

  function getSignalTypeTone(signalType) {
    const s = String(signalType || "").trim().toLowerCase()
    if (["comprar", "compra", "call", "buy", "long"].includes(s)) return "compra"
    if (["venda", "vender", "put", "sell", "short"].includes(s)) return "venda"
    return "neutro"
  }

  // Entrada após encontrar sinal
  // ENTRY_MODE: 'delay' | 'next_candle'
  const ENTRY_MODE = 'next_candle'
  const ENTRY_DELAY_SECONDS = 60

  let bankrollEl, totalOpsEl, expectedWinsEl, payoutEl, stakeModeEl, stakeValueEl, stakeValueLabel, stakeValueText
  let generateBtn, loadingOverlay, loadingMessageEl
  let operationsEl, resetBtn, saveSettingsBtn
  let bankrollDisplay, projectedBalanceEl, projectedReturnEl, allowedLossesEl, winRateEl, realProfitBox, realProfitEl
  let winsCountEl, lossesCountEl, pendingCountEl
  let signalModal,
    closeModal,
    ackBtn,
    signalAssetEl,
    signalConfidenceEl,
    signalAnalysesEl,
    signalTimestampEl,
    signalTypeEl,
    confluenceCountEl
  let noSignalModal, closeNoSignalModal, ackNoSignalBtn, noSignalConfluencesEl, noSignalAnalysesEl
  let confirmModal, confirmMessage, confirmYes, confirmNo
  let toggleSidebar, sidebar
  let profileBadgeBtn, profileBadge
  let confirmCallback = null

  function showToast(message, type = "info") {
    const toast = document.createElement("div")
    toast.className = `toast toast-${type}`
    toast.innerHTML = `
      <div class="toast-content">
        <span class="toast-icon">${type === "success" ? "✓" : type === "error" ? "✕" : type === "warning" ? "⚠" : "ℹ"}</span>
        <span class="toast-message">${message}</span>
      </div>
    `
    document.body.appendChild(toast)

    setTimeout(() => toast.classList.add("toast-show"), 10)

    setTimeout(() => {
      toast.classList.remove("toast-show")
      setTimeout(() => toast.remove(), 300)
    }, 3000)
  }

  // Expor showToast globalmente para uso em outros scripts
  window.showToast = showToast

  async function saveSettings() {
    const settings = {
      bankroll: state.bankroll,
      totalOps: state.totalOps,
      expectedWins: state.expectedWins,
      payout: state.payout,
      stakeMode: state.stakeMode,
      stakeValue: state.stakeValue,
    }

    try {
      localStorage.setItem("settings", JSON.stringify(settings))
      showToast("Configurações salvas com sucesso!", "success")
    } catch (error) {
      console.error("Error saving settings:", error)
      showToast("Erro ao salvar configurações", "error")
    }
  }

  async function loadSettings() {
    try {
      const settingsStr = localStorage.getItem("settings")
      if (settingsStr) {
        const settings = JSON.parse(settingsStr)
        Object.assign(state, settings)
        updateInputsFromState()
        recalc()
      }
    } catch (error) {
      console.error("Error loading settings:", error)
    }
  }

  function updateInputsFromState() {
    bankrollEl.value = state.bankroll
    totalOpsEl.value = state.totalOps
    expectedWinsEl.value = state.expectedWins
    payoutEl.value = state.payout
    stakeModeEl.value = state.stakeMode
    stakeValueEl.value = state.stakeValue
    if (stakeValueText) {
      stakeValueText.textContent = state.stakeMode === "percent" ? "Percentual (%)" : "Valor (US$)"
    }
  }

  function validateInputs() {
    const errors = []

    if (state.bankroll <= 0) {
      errors.push("Banca deve ser maior que zero")
    }

    if (state.totalOps < 1) {
      errors.push("Total de operações deve ser no mínimo 1")
    }

    if (state.expectedWins > state.totalOps) {
      errors.push("Acertos não pode ser maior que Total de Operações")
    }

    if (state.payout < 1) {
      errors.push("Payout deve ser maior ou igual a 1.0")
    }

    if (state.stakeValue <= 0) {
      errors.push("Valor do stake deve ser maior que zero")
    }

    if (state.stakeMode === "percent" && state.stakeValue > 100) {
      errors.push("Percentual não pode ser maior que 100%")
    }

    if (state.stakeMode === "percent" && state.stakeValue > 5) {
      showToast("Atenção: Stake acima de 5% é considerado arriscado!", "warning")
    }

    if (errors.length > 0) {
      showToast(errors[0], "error")
      return false
    }

    return true
  }

  function applyCustomTheme() {
    // Prefer backend-provided theme saved by apiClient
    const clientThemeStr = localStorage.getItem("client_theme")
    const legacyThemeStr = localStorage.getItem("theme")
    const theme = clientThemeStr ? JSON.parse(clientThemeStr) : legacyThemeStr ? JSON.parse(legacyThemeStr) : {}

    if (Object.keys(theme).length > 0) {
      const root = document.documentElement

      // Handle backend keys - Mapeamento correto das cores do painel admin
      if (theme.primary_color) {
        root.style.setProperty("--accent", theme.primary_color)
        root.style.setProperty("--accent-hover", theme.secondary_color || theme.primary_color)
      }
      if (theme.secondary_color) {
        root.style.setProperty("--accent-hover", theme.secondary_color)
      }
      if (theme.success_color) {
        root.style.setProperty("--success", theme.success_color)
      }
      if (theme.danger_color) {
        root.style.setProperty("--danger", theme.danger_color)
      }
      if (theme.accent_color) {
        root.style.setProperty("--warning", theme.accent_color)
      }
      if (theme.background_color) {
        root.style.setProperty("--bg-primary", theme.background_color)
      }
      if (theme.sidebar_color) {
        root.style.setProperty("--bg-secondary", theme.sidebar_color)
        root.style.setProperty("--bg-tertiary", theme.sidebar_color)
      }
      if (theme.text_color) {
        root.style.setProperty("--text-primary", theme.text_color)
      }

      // Legacy keys fallback
      if (theme.primary) {
        root.style.setProperty("--accent", theme.primary)
        root.style.setProperty("--accent-hover", theme.secondary || theme.primary)
      }
      if (theme.success) root.style.setProperty("--success", theme.success)
      if (theme.danger) root.style.setProperty("--danger", theme.danger)
      if (theme.bg) root.style.setProperty("--bg-primary", theme.bg)
      if (theme.text) root.style.setProperty("--text-primary", theme.text)
      
      console.log("✅ Tema personalizado aplicado:", theme)
    }
  }

  // Apply theme on load
  applyCustomTheme()

  // Test function to check client data (available in console)
  window.testClientData = function() {
    console.log("=== CLIENT DATA DEBUG ===")
    console.log("client_data:", localStorage.getItem("client_data"))
    console.log("user_data:", localStorage.getItem("user_data"))
    console.log("access_token:", localStorage.getItem("access_token"))
    console.log("user_role:", localStorage.getItem("user_role"))
    
    const clientDataStr = localStorage.getItem("client_data")
    if (clientDataStr) {
      const clientData = JSON.parse(clientDataStr)
      console.log("Parsed client_data:", clientData)
      console.log("iframe_url:", clientData.iframe_url)
    }
    
    const userDataStr = localStorage.getItem("user_data")
    if (userDataStr) {
      const userData = JSON.parse(userDataStr)
      console.log("Parsed user_data:", userData)
      console.log("iframe_url:", userData.iframe_url)
    }
  }

  // Load dynamic iframe URL from client configuration
  function loadIframeUrl() {
    try {
      // Try to get iframe_url from client_data (new) or fallback to user_data
      const clientDataStr = localStorage.getItem("client_data")
      const userDataStr = localStorage.getItem("user_data")
      
      console.log("[v0] Loading iframe URL - client_data:", clientDataStr)
      console.log("[v0] Loading iframe URL - user_data:", userDataStr)
      
      let iframeUrl = null
      
      // Try client_data first (saved by api-client.js for both token users and client admins)
      if (clientDataStr) {
        const clientData = JSON.parse(clientDataStr)
        iframeUrl = clientData.iframe_url
        console.log("[v0] Found iframe_url in client_data:", iframeUrl)
      }
      
      // Fallback to user_data if not found
      if (!iframeUrl && userDataStr) {
        const userData = JSON.parse(userDataStr)
        iframeUrl = userData.iframe_url
        console.log("[v0] Found iframe_url in user_data:", iframeUrl)
      }
      
      // Set iframe src
      const tradingIframe = document.getElementById("tradingIframe")
      if (tradingIframe) {
        if (iframeUrl && iframeUrl.startsWith('http')) {
          // Valid URL found
          tradingIframe.src = iframeUrl
          console.log("[v0] Trading iframe loaded:", iframeUrl)
        } else {
          // Fallback to default if no valid URL found
          tradingIframe.src = "https://www.tradingview.com"
          console.warn("[v0] No valid iframe_url found, using default. Found:", iframeUrl)
        }
      } else {
        console.error("[v0] Trading iframe element not found!")
      }
    } catch (error) {
      console.error("[v0] Failed to load iframe URL:", error)
      // Fallback to default on error
      const tradingIframe = document.getElementById("tradingIframe")
      if (tradingIframe) {
        tradingIframe.src = "https://www.tradingview.com"  // Default fallback
      }
    }
  }

  async function init() {
    console.log("[DEBUG] init() iniciada")
    await new Promise((resolve) => setTimeout(resolve, 50))

    // Load dynamic iframe URL
    loadIframeUrl()
    console.log("[DEBUG] iframe URL carregada")

    // Get all elements
    generateBtn = $("#generateBtn")
    console.log("[DEBUG] generateBtn encontrado:", generateBtn)
    bankrollEl = $("#bankroll")
    totalOpsEl = $("#totalOps")
    expectedWinsEl = $("#expectedWins")
    payoutEl = $("#payout")
    stakeModeEl = $("#stakeMode")
    stakeValueEl = $("#stakeValue")
    stakeValueLabel = $("#stakeValueLabel")
    stakeValueText = $("#stakeValueText")
    loadingOverlay = $("#loadingOverlay")
    loadingMessageEl = $("#loadingMessage")
    operationsEl = $("#operations")
    resetBtn = $("#resetBtn")
    saveSettingsBtn = $("#saveSettingsBtn")
    bankrollDisplay = $("#bankrollDisplay")
    projectedBalanceEl = $("#projectedBalance")
    projectedReturnEl = $("#projectedReturn")
    allowedLossesEl = $("#allowedLosses")
    winRateEl = $("#winRate")
    realProfitBox = $("#realProfitBox")
    realProfitEl = $("#realProfit")
    winsCountEl = $("#winsCount")
    lossesCountEl = $("#lossesCount")
    pendingCountEl = $("#pendingCount")
    signalModal = $("#signalModal")
    closeModal = $("#closeModal")
    ackBtn = $("#ackBtn")
    signalAssetEl = $("#signalAsset")
    signalConfidenceEl = $("#signalConfidence")
    signalAnalysesEl = $("#signalAnalyses")
    signalTimestampEl = $("#signalTimestamp")
    signalTypeEl = $("#signalType")
    confluenceCountEl = $("#confluenceCount")
    noSignalModal = $("#noSignalModal")
    closeNoSignalModal = $("#closeNoSignalModal")
    ackNoSignalBtn = $("#ackNoSignalBtn")
    noSignalConfluencesEl = $("#noSignalConfluences")
    noSignalAnalysesEl = $("#noSignalAnalyses")
    confirmModal = $("#confirmModal")
    confirmMessage = $("#confirmMessage")
    confirmYes = $("#confirmYes")
    confirmNo = $("#confirmNo")
    toggleSidebar = $("#toggleSidebar")
    sidebar = $("#sidebar")
    profileBadgeBtn = $("#profileBadgeBtn")
    profileBadge = $("#profileBadge")

    const logoutBtn = $("#logoutBtn")
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        localStorage.removeItem("isLoggedIn")
        localStorage.removeItem("userType")
        localStorage.removeItem("userEmail")
        localStorage.removeItem("userToken")
        localStorage.removeItem("tokenName")
        window.location.href = "login.html"
      })
    }

    const adminPanelBtn = $("#adminPanelBtn")
    if (adminPanelBtn) {
      const userRole = localStorage.getItem("user_role")
      // Show admin panel button for both "client" (White Label client) and "admin" (legacy)
      if (userRole === "client" || userRole === "admin") {
        adminPanelBtn.style.display = "block"
      } else {
        adminPanelBtn.style.display = "none"
      }
    }

    await loadSettings()

    // Garantir que a UI de gestão de banca renderize imediatamente
    // (mesmo quando não há settings salvos no localStorage).
    if (bankrollEl && totalOpsEl) {
      updateInputsFromState()
      recalc()
    }

    // Wire inputs (only if they exist on current page)
    if (bankrollEl) {
      bankrollEl.addEventListener("input", () => {
        state.bankroll = Number(bankrollEl.value || 0)
        recalc()
      })
    }

    if (totalOpsEl) {
      totalOpsEl.addEventListener("input", () => {
        state.totalOps = Math.max(1, Number(totalOpsEl.value || 1))
        if (validateInputs()) recalc()
      })
    }

    if (expectedWinsEl) {
      expectedWinsEl.addEventListener("input", () => {
        state.expectedWins = Math.max(0, Number(expectedWinsEl.value || 0))
        if (validateInputs()) recalc()
      })
    }

    if (payoutEl) {
      payoutEl.addEventListener("input", () => {
        state.payout = Number(payoutEl.value || 1.0)
        if (validateInputs()) recalc()
      })
    }

    if (stakeModeEl) {
      stakeModeEl.addEventListener("change", () => {
        state.stakeMode = stakeModeEl.value
        if (stakeValueText) {
          stakeValueText.textContent = state.stakeMode === "percent" ? "Percentual (%)" : "Valor (US$)"
        }
        recalc()
      })
    }

    if (stakeValueEl) {
      stakeValueEl.addEventListener("input", () => {
        state.stakeValue = Number(stakeValueEl.value || 0)
        if (validateInputs()) recalc()
      })
    }

    if (generateBtn) {
      console.log("[DEBUG] Vinculando evento click ao generateBtn")
      generateBtn.addEventListener("click", () => {
        console.log("[DEBUG] Evento click disparado!")
        handleGenerateSignal()
      })
      console.log("[DEBUG] Evento vinculado com sucesso!")
    } else {
      console.error("[ERRO] generateBtn não foi encontrado!")
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", () =>
        showConfirmation("Tem certeza que deseja resetar todas as operações?", resetOperations),
      )
    }
    if (saveSettingsBtn) {
      saveSettingsBtn.addEventListener("click", saveSettings)
    }

    if (closeModal) {
      closeModal.addEventListener("click", () => hideSignalModal())
    }
    if (ackBtn) {
      ackBtn.addEventListener("click", () => hideSignalModal())
    }

    if (closeNoSignalModal) {
      closeNoSignalModal.addEventListener("click", () => hideNoSignalModal())
    }
    if (ackNoSignalBtn) {
      ackNoSignalBtn.addEventListener("click", () => hideNoSignalModal())
    }

    if (confirmYes) {
      confirmYes.addEventListener("click", () => {
        hideConfirmation()
        if (confirmCallback) confirmCallback()
      })
    }

    if (confirmNo) {
      confirmNo.addEventListener("click", hideConfirmation)
    }

    // Sidebar toggle
    if (toggleSidebar) {
      toggleSidebar.addEventListener("click", () => {
        state.sidebarCollapsed = !state.sidebarCollapsed
        if (sidebar) {
          sidebar.classList.toggle("collapsed")
        }
        const icon = $("#toggleIcon")
        if (icon) {
          icon.textContent = state.sidebarCollapsed ? "→" : "←"
        }
      })
    }

    // Profile badge click - trocar perfil
    if (profileBadgeBtn) {
      profileBadgeBtn.addEventListener("click", () => {
        showProfileChangeModal()
      })
    }

    // Mostrar perfil atual
    updateProfileBadge()

    recalc()
    
    console.log("[DEBUG] init() concluída com sucesso!")
  }

  function showConfirmation(message, callback) {
    confirmMessage.innerText = message
    confirmCallback = callback
    confirmModal.classList.remove("hidden")
  }

  function hideConfirmation() {
    confirmModal.classList.add("hidden")
    confirmCallback = null
  }

  function updateProfileBadge() {
    const profile = localStorage.getItem('investor_profile') || 'moderado'
    
    const icons = {
      conservador: '🛡️',
      moderado: '⚖️',
      agressivo: '⚡'
    }
    
    const names = {
      conservador: 'Conservador',
      moderado: 'Moderado',
      agressivo: 'Arrojado'
    }
    
    if (profileBadge) {
      profileBadge.textContent = `${icons[profile]} ${names[profile]}`
    }
  }

  function showProfileChangeModal() {
    const currentProfile = localStorage.getItem('investor_profile') || 'moderado'
    
    const profiles = [
      { id: 'conservador', icon: '🛡️', name: 'Conservador', desc: 'Mais seguro, análises demoradas (5+ confluências)' },
      { id: 'moderado', icon: '⚖️', name: 'Moderado', desc: 'Equilibrado entre velocidade e qualidade (3+ confluências)' },
      { id: 'agressivo', icon: '⚡', name: 'Arrojado', desc: 'Mais rápido, mais sinais (2+ confluências)' }
    ]
    
    const profileOptions = profiles.map(p => {
      const selected = p.id === currentProfile ? ' (Atual)' : ''
      const style = p.id === currentProfile ? 'style="border: 2px solid var(--accent); background: rgba(59, 130, 246, 0.1);"' : ''
      return `
        <div class="profile-option" ${style} onclick="changeProfile('${p.id}')">
          <div style="font-size: 32px; margin-bottom: 8px;">${p.icon}</div>
          <div style="font-weight: 600; margin-bottom: 4px;">${p.name}${selected}</div>
          <div style="font-size: 12px; color: var(--text-secondary);">${p.desc}</div>
        </div>
      `
    }).join('')
    
    confirmMessage.innerHTML = `
      <div style="margin-bottom: 20px;">
        <h3 style="margin-bottom: 8px;">Trocar Perfil de Análise</h3>
        <p style="font-size: 13px; color: var(--text-secondary);">Escolha como os sinais serão gerados:</p>
      </div>
      <div style="display: grid; gap: 12px;">
        ${profileOptions}
      </div>
    `
    
    confirmYes.style.display = 'none'
    confirmNo.textContent = 'Cancelar'
    confirmModal.classList.remove('hidden')
  }

  // Função global para trocar perfil (chamada pelo onclick)
  window.changeProfile = function(profileType) {
    localStorage.setItem('investor_profile', profileType)
    updateProfileBadge()
    hideConfirmation()
    
    const names = {
      conservador: 'Conservador 🛡️',
      moderado: 'Moderado ⚖️',
      agressivo: 'Arrojado ⚡'
    }
    
    showToast(`Perfil alterado para ${names[profileType]}!`, 'success')
    
    // Restaurar botão yes
    confirmYes.style.display = 'block'
    confirmNo.textContent = 'Não'
  }

  function recalc() {
    // Only run if we have the necessary elements (admin page)
    if (!bankrollEl || !totalOpsEl) return
    
    if (!validateInputs()) return

    const stake = state.stakeMode === "percent" ? state.bankroll * (state.stakeValue / 100) : state.stakeValue
    const profitPerWin = stake * (state.payout - 1)
    const losses = Math.max(0, state.totalOps - state.expectedWins)
    const expectedProfit = state.expectedWins * profitPerWin - losses * stake
    const projected = state.bankroll + expectedProfit
    const returnPercent = state.bankroll ? (expectedProfit / state.bankroll) * 100 : 0
    const rate = state.totalOps ? (state.expectedWins / state.totalOps) * 100 : 0

    state.projectedBalance = projected
    state.projectedReturn = returnPercent
    state.allowedLosses = losses
    state.winRate = rate

    if (!state.operations || state.operations.length !== state.totalOps) {
      state.operations = Array.from({ length: state.totalOps }, (_, i) => ({
        id: i + 1,
        stake: stake,
        result: "pending",
      }))
    } else {
      state.operations = state.operations.map((op) => ({ ...op, stake }))
    }

    updateUI()
  }

  function updateUI() {
    // Only run if we have the necessary elements (admin page)
    if (!bankrollDisplay) return
    
    bankrollDisplay.innerText = fmtCurrency(state.bankroll)
    if (projectedBalanceEl) {
      projectedBalanceEl.innerText = fmtCurrency(state.projectedBalance)
    }
    if (projectedReturnEl) {
      projectedReturnEl.innerText = (state.projectedReturn >= 0 ? "+" : "") + state.projectedReturn.toFixed(2) + "%"
    }
    if (allowedLossesEl) {
      allowedLossesEl.innerText = String(state.allowedLosses)
    }
    if (winRateEl) {
      winRateEl.innerText = state.winRate.toFixed(1) + "%"
    }

    const wins = state.operations.filter((o) => o.result === "win").length
    const losses = state.operations.filter((o) => o.result === "loss").length
    const stake = state.operations[0]?.stake || 0
    const real = wins * (stake * (state.payout - 1)) - losses * stake
    state.realProfit = real
    if (realProfitBox && realProfitEl) {
      if (real !== 0) {
        realProfitBox.classList.remove("hidden")
        realProfitEl.innerText = (real >= 0 ? "+" : "") + fmtCurrency(real)
      } else {
        realProfitBox.classList.add("hidden")
      }
    }

    if (operationsEl) {
      operationsEl.innerHTML = ""
      state.operations.forEach((op) => {
        const btn = document.createElement("button")
        btn.className = "op-btn " + (op.result === "win" ? "win" : op.result === "loss" ? "loss" : "")
        btn.innerHTML = `<div><strong>#${op.id}</strong> <div style="font-size:11px;color:var(--text-secondary);">Stake: ${fmtCurrency(op.stake)}</div></div><div style="min-width:60px;text-align:right;font-weight:600;">${op.result.toUpperCase()}</div>`
        btn.addEventListener("click", () => toggleOperationResult(op.id))
        operationsEl.appendChild(btn)
      })
    }

    if (winsCountEl) {
      winsCountEl.innerText = String(state.operations.filter((o) => o.result === "win").length)
    }
    if (lossesCountEl) {
      lossesCountEl.innerText = String(state.operations.filter((o) => o.result === "loss").length)
    }
    if (pendingCountEl) {
      pendingCountEl.innerText = String(state.operations.filter((o) => o.result === "pending").length)
    }
  }

  function toggleOperationResult(id) {
    state.operations = state.operations.map((op) => {
      if (op.id === id) {
        const next = op.result === "pending" ? "win" : op.result === "win" ? "loss" : "pending"

        if (next === "win") {
          showToast(`Operação #${id} marcada como WIN!`, "success")
        } else if (next === "loss") {
          showToast(`Operação #${id} marcada como LOSS`, "error")
        }

        return { ...op, result: next }
      }
      return op
    })
    updateUI()
  }

  function resetOperations() {
    state.operations = state.operations.map((op) => ({ ...op, result: "pending" }))
    updateUI()
    showToast("Operações resetadas com sucesso", "info")
  }

  async function generateRealSignal() {
    try {
      // 🎯 NOVA FUNCIONALIDADE: Analisa TODOS os ativos de uma vez
      // Benefícios:
      // - Muito mais rápido para encontrar sinais
      // - Usa cache inteligente para evitar rate limit
      // - Retorna o MELHOR sinal automaticamente
      // - Mostra estatísticas de análise
      
      console.log('[v1] Iniciando análise de TODOS os ativos...')
      
      // Obter perfil do investidor
      const profile = localStorage.getItem('investor_profile') || 'moderado'
      console.log(`[Perfil] Usando perfil: ${profile}`)
      
      const response = await fetch(`/api/signals/analyze-binary-all?profile=${profile}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'application/json'
        }
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Erro desconhecido' }))
        throw new Error(errorData.error || `Erro ${response.status}`)
      }
      
      const result = await response.json()
      
      console.log('[Análise Multi-Ativos] Resultado:', result)
      
      // Mostrar estatísticas de análise
      if (result.statistics) {
        const stats = result.statistics
        console.log(`📊 Estatísticas: ${stats.valid_signals_found} sinais válidos em ${stats.successful_analyses} ativos (${stats.elapsed_time_seconds}s)`)
      }
      
      // Formatar símbolo para exibição
      const assetSymbol = result.symbol || 'N/A'
      const formattedAsset = formatAssetSymbol(assetSymbol)
      
      // Verificar se tem sinal válido
      if (result.has_signal) {
        // Calcular nível de confiança em estrelas (1-5)
        const confidenceLevel = Math.min(5, Math.ceil(result.confidence / 20))
        
        // Mostrar estatísticas ao usuário
        let statsMessage = ''
        if (result.statistics) {
          statsMessage = ` (${result.statistics.valid_signals_found} sinais encontrados em ${result.statistics.total_analyzed} ativos)`
        }
        
        console.log(`✅ Melhor sinal: ${assetSymbol} - ${result.signal_type} (${result.confidence}%)${statsMessage}`)
        
        return {
          asset: formattedAsset,
          symbol: assetSymbol,
          probability: result.confidence,
          analyses: result.analyses || [],
          signalType: result.signal_type,
          timestamp: result.timestamp,
          confluences: result.confluences_count,
          confidenceLevel: confidenceLevel,
          hasSignal: true,
          detectedConfluences: result.confluences || [],
          entry: result.entry_timing || {},
          timeframe_analysis: result.timeframe_analysis || {},
          statistics: result.statistics
        }
      } else {
        // Sem sinal válido em nenhum ativo
        let statsMessage = ''
        if (result.statistics) {
          statsMessage = ` Analisados ${result.statistics.successful_analyses} ativos em ${result.statistics.elapsed_time_seconds}s.`
        }
        
        console.log(`⚠️ Nenhum sinal válido encontrado.${statsMessage}`)
        
        return {
          asset: formattedAsset,
          symbol: assetSymbol,
          probability: result.confidence || 0,
          analyses: result.analyses || [],
          signalType: 'NEUTRO',
          timestamp: result.timestamp,
          confluences: result.confluences_count || 0,
          confidenceLevel: 0,
          hasSignal: false,
          missingConfluences: [
            `Nenhum sinal com 3+ confluências e 75%+ confiança encontrado`,
            `${result.statistics?.successful_analyses || 0} ativos analisados`,
            'Condições de mercado não favoráveis no momento',
            'Aguarde alguns minutos e tente novamente'
          ],
          detectedConfluences: result.confluences || [],
          statistics: result.statistics
        }
      }
      
    } catch (error) {
      console.error("Erro ao gerar análise:", error)
      
      // ✅ Mensagem genérica amigável - não expõe problemas técnicos ao usuário
      let errorMessage = "📊 Mercado instável no momento. Aguarde alguns minutos e tente novamente."
      
      // Log completo apenas no console para debug
      if (error.message) {
        if (error.message.includes('451') || error.message.includes('bloqueando') || error.message.includes('restrições') || 
            error.message.includes('Timeout') || error.message.includes('timeout') ||
            error.message.includes('Network') || error.message.includes('fetch')) {
          // Todos os erros de API/rede = "mercado instável"
          errorMessage = "📊 Não foram encontradas análises seguras no momento. O mercado está instável, aguarde alguns minutos e tente novamente."
        } else if (error.message.length < 100 && !error.message.includes('API') && !error.message.includes('http')) {
          // Apenas mensagens curtas e não-técnicas
          errorMessage = error.message
        }
      }
      
      showToast(errorMessage, "warning")
      throw error
    }
  }

  async function handleGenerateSignal() {
    console.log("[DEBUG] handleGenerateSignal chamada!")
    console.log("[DEBUG] state.isLoading:", state.isLoading)
    console.log("[DEBUG] loadingOverlay:", loadingOverlay)
    console.log("[DEBUG] sidebar:", sidebar)
    
    if (state.isLoading) {
      console.log("[DEBUG] Já está carregando, ignorando clique")
      return
    }

    state.isLoading = true
    generateBtn.disabled = true
    
    console.log("[DEBUG] Verificando sidebar...")
    // Garantir que a sidebar está visível quando o loading inicia
    if (sidebar && sidebar.classList.contains('collapsed')) {
      sidebar.classList.remove('collapsed')
      console.log("[DEBUG] Sidebar expandida")
    }
    
    console.log("[DEBUG] Mostrando overlay de loading...")
    if (loadingOverlay) {
      loadingOverlay.classList.remove("hidden")
      console.log("[DEBUG] Loading overlay mostrado!")
    } else {
      console.error("[ERRO] loadingOverlay não encontrado!")
    }

    // Obter mensagens de loading baseadas no perfil
    const profile = localStorage.getItem('investor_profile') || 'moderado'
    const messages = state.loadingMessagesByProfile[profile]
    
    let idx = 0
    loadingMessageEl.innerText = messages[idx]

    state.loadingInterval = setInterval(() => {
      idx = (idx + 1) % messages.length
      loadingMessageEl.innerText = messages[idx]
    }, 800)

    try {
      // ✅ CORREÇÃO: Analisar apenas 1 ativo por vez (sem loop forçado)
      const result = await generateRealSignal()
      state.signalData = result

      setTimeout(() => {
        clearInterval(state.loadingInterval)
        state.isLoading = false
        generateBtn.disabled = false
        loadingOverlay.classList.add("hidden")

        if (state.signalData && state.signalData.hasSignal) {
          showSignalModal()
          showToast("Sinal identificado com alta confiança!", "success")
        } else {
          showNoSignalModal()
          showToast("Mercado sem oportunidades claras no momento", "warning")
        }
      }, 2500)
    } catch (error) {
      clearInterval(state.loadingInterval)
      state.isLoading = false
      generateBtn.disabled = false
      loadingOverlay.classList.add("hidden")
      
      // Mensagem mais amigável para erros de API
      console.error("Erro ao gerar análise:", error)
    }
  }

  // Helper to get custom analysis label
  function getAnalysisLabel(analysisName) {
    if (!window.clientCustomization || !window.clientCustomization.isLoaded()) {
      return analysisName;
    }
    
    // Map common analysis names to customization keys
    const nameToKeyMap = {
      'RSI': 'rsi',
      'RSI (Índice de Força Relativa)': 'rsi',
      'MACD': 'macd',
      'Bandas de Bollinger': 'bollinger',
      'Bollinger Bands': 'bollinger',
      'Média Móvel Exponencial': 'ema',
      'EMA': 'ema',
      'Retração de Fibonacci': 'fibonacci',
      'Fibonacci': 'fibonacci',
      'Volume': 'volume',
      'Suporte e Resistência': 'support_resistance',
      'Suporte/Resistência': 'support_resistance'
    };
    
    // Try to find a matching key
    const key = nameToKeyMap[analysisName];
    if (key) {
      return window.clientCustomization.getAnalysisLabel(key);
    }
    
    // Return original name if no custom label found
    return analysisName;
  }

  function showSignalModal() {
    const { asset, signalType, confidenceLevel, analyses, confluences, timestamp, entry } = state.signalData

    // Formatar o nome do ativo se ainda não estiver no formato correto
    const formattedAsset = formatAssetSymbol(asset) || asset
    signalAssetEl.innerText = formattedAsset

    const stars = "⭐".repeat(confidenceLevel)
    signalConfidenceEl.innerHTML = `${stars} ${confidenceLevel}/5`

    confluenceCountEl.innerText = `${confluences}/7`

    signalTypeEl.innerText = signalType
    signalTypeEl.className = `signal-badge ${signalType.toLowerCase()}`

    // Mostrar horário + timeframe logo abaixo de COMPRA/VENDA
    const tfLabel = "M1"
    const headerTime = formatTimeHHMM(entry?.recommended_time) || formatTimeHHMM(timestamp)
    signalTimestampEl.innerText = headerTime ? `${headerTime} - ${tfLabel}` : tfLabel

    // Explicação do perfil usado
    const profile = localStorage.getItem('investor_profile') || 'moderado'
    const profileExplanations = {
      conservador: 'Este sinal passou pelos critérios rigorosos do perfil <strong>Conservador 🛡️</strong> (5+ confluências)',
      moderado: 'Este sinal atende aos critérios equilibrados do perfil <strong>Moderado ⚖️</strong> (3+ confluências)',
      agressivo: 'Este sinal foi detectado rapidamente pelo perfil <strong>Arrojado ⚡</strong> (2+ confluências)'
    }
    
    const profileBlock = `<div class="analysis-item confirmed" style="background: rgba(59, 130, 246, 0.05); border: 1px solid rgba(59, 130, 246, 0.2); margin-bottom: 12px;">
      <span class="analysis-icon">ℹ️</span>
      <div>
        <strong style="font-size: 13px;">Perfil de Análise</strong>
        <p style="font-size: 13px; margin-top: 4px;">${profileExplanations[profile]}</p>
      </div>
    </div>`

    // Mostrar timing de entrada de forma didática
    let entryBlock = ''
    if (entry) {
      const entryIcon = entry.timing === 'immediate' ? '✅' : entry.timing === 'wait' ? '⏰' : '⏳'
      const entryStatus = entry.timing === 'immediate' ? 'confirmed' : 'warning'
      const entryTitle = entry.timing === 'immediate' ? '✅ MOMENTO DE ENTRADA' : 
                         entry.timing === 'wait' ? '⏰ AGUARDE PARA ENTRAR' : 
                         '⏳ AGUARDE PRÓXIMA VELA'

      entryBlock = `<div class="analysis-item ${entryStatus}" style="background: ${entry.timing === 'immediate' ? 'rgba(34, 197, 94, 0.1)' : 'rgba(245, 158, 11, 0.1)'}; border: 2px solid ${entry.timing === 'immediate' ? 'rgba(34, 197, 94, 0.3)' : 'rgba(245, 158, 11, 0.3)'}; margin-bottom: 12px;">
        <span class="analysis-icon">${entryIcon}</span>
        <div>
          <strong style="font-size: 14px;">${entryTitle}</strong>
          <p style="font-weight: 600; color: var(--text-primary);">${entry.reason}</p>
          <p style="font-size: 13px; margin-top: 4px;">${entry.explanation || ''}</p>
        </div>
      </div>`
    }

    signalAnalysesEl.innerHTML = profileBlock + entryBlock + analyses
      .map(
        (a) => `
      <div class="analysis-item ${a.status}">
        <span class="analysis-icon">${a.status === "confirmed" ? "✓" : a.status === "neutral" ? "○" : a.status === "warning" ? "⚠" : "✕"}</span>
        <div>
          <strong>${getAnalysisLabel(a.name)}</strong>
          <p>${a.description}</p>
        </div>
      </div>
    `,
      )
      .join("")

    signalModal.classList.remove("hidden")
    
    // Garantir que a sidebar está visível quando o modal abre
    if (sidebar.classList.contains('collapsed')) {
      sidebar.classList.remove('collapsed')
    }
  }

  function hideSignalModal() {
    signalModal.classList.add("hidden")
  }

  function showNoSignalModal() {
    const { confluences, analyses, missingConfluences } = state.signalData

    noSignalConfluencesEl.innerText = `${confluences}/7`

    noSignalAnalysesEl.innerHTML = analyses
      .map(
        (a) => `
      <div class="analysis-item ${a.status}">
        <span class="analysis-icon">${a.status === "confirmed" ? "✓" : a.status === "neutral" ? "○" : a.status === "warning" ? "⚠" : "✕"}</span>
        <div>
          <strong>${getAnalysisLabel(a.name)}</strong>
          <p>${a.description}</p>
        </div>
      </div>
    `,
      )
      .join("")

    if (missingConfluences && missingConfluences.length > 0) {
      noSignalAnalysesEl.innerHTML += `
        <div style="margin-top:16px;padding:12px;background:rgba(245,158,11,0.1);border-radius:8px;border:1px solid rgba(245,158,11,0.3);">
          <h4 style="margin:0 0 8px 0;font-size:12px;color:var(--warning);">Motivos da rejeição:</h4>
          ${missingConfluences.map((reason) => `<p style="font-size:12px;color:var(--text-secondary);margin:4px 0;">• ${reason}</p>`).join("")}
        </div>
      `
    }

    noSignalModal.classList.remove("hidden")
    
    // Garantir que a sidebar está visível quando o modal abre
    if (sidebar.classList.contains('collapsed')) {
      sidebar.classList.remove('collapsed')
    }
  }

  function hideNoSignalModal() {
    noSignalModal.classList.add("hidden")
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init)
  } else {
    init()
  }
})()

// Enforce auth via JWT presence
const accessToken = localStorage.getItem("access_token")
if (!accessToken) {
  window.location.href = "login.html"
}

// Event listeners para Glossário e FAQ
document.getElementById('glossaryBtn')?.addEventListener('click', () => {
  document.getElementById('glossarySection').style.display = 'block'
})

document.getElementById('faqBtn')?.addEventListener('click', () => {
  document.getElementById('faqSection').style.display = 'block'
})
