/**
 * Sistema de Autocomplete e Validação de Ativos da Binance
 * Evita que usuários adicionem ativos inválidos
 */

class AssetAutocomplete {
  constructor() {
    this.allSymbols = []
    this.popularPairs = [
      'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'ADAUSDT', 'DOGEUSDT',
      'XRPUSDT', 'DOTUSDT', 'UNIUSDT', 'LTCUSDT', 'LINKUSDT',
      'SOLUSDT', 'MATICUSDT', 'AVAXUSDT', 'ATOMUSDT', 'ETCUSDT'
    ]
    this.cache = null
    this.cacheTimestamp = null
    this.CACHE_TTL = 3600000 // 1 hora
  }

  /**
   * Carrega todos os símbolos disponíveis na Binance
   */
  async loadAllSymbols() {
    try {
      // Verificar cache
      if (this.cache && this.cacheTimestamp && (Date.now() - this.cacheTimestamp < this.CACHE_TTL)) {
        return this.cache
      }

      // Buscar da API
      const response = await fetch('/api/signals/binance/symbols', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token') || ''}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        console.warn('Falha ao carregar símbolos completos, usando lista popular')
        this.cache = this.popularPairs
        return this.popularPairs
      }

      const data = await response.json()
      this.allSymbols = data.symbols || this.popularPairs
      this.cache = this.allSymbols
      this.cacheTimestamp = Date.now()
      
      return this.allSymbols
    } catch (error) {
      console.error('Erro ao carregar símbolos:', error)
      return this.popularPairs
    }
  }

  /**
   * Filtra símbolos baseado no input do usuário
   */
  filterSymbols(query) {
    if (!query) return this.popularPairs

    const upperQuery = query.toUpperCase()
    const symbols = this.allSymbols.length > 0 ? this.allSymbols : this.popularPairs

    // Priorizar matches que começam com a query
    const startsWith = symbols.filter(s => s.startsWith(upperQuery))
    const contains = symbols.filter(s => !s.startsWith(upperQuery) && s.includes(upperQuery))

    return [...startsWith, ...contains].slice(0, 10) // Limitar a 10 sugestões
  }

  /**
   * Valida se um símbolo existe na Binance
   */
  async validateSymbol(symbol) {
    try {
      const cleanSymbol = symbol.replace('/', '').toUpperCase()
      
      const response = await fetch(`/api/signals/binance/validate?symbol=${encodeURIComponent(cleanSymbol)}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token') || ''}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        return { valid: false, message: 'Erro ao validar símbolo' }
      }

      const data = await response.json()
      return data
    } catch (error) {
      console.error('Erro ao validar símbolo:', error)
      return { valid: false, message: 'Erro de conexão' }
    }
  }

  /**
   * Formata símbolo para exibição (BTCUSDT -> BTC/USDT)
   */
  formatSymbol(symbol) {
    if (symbol.includes('/')) return symbol
    
    const commonQuotes = ['USDT', 'BUSD', 'USDC', 'BTC', 'ETH', 'BNB']
    
    for (const quote of commonQuotes) {
      if (symbol.endsWith(quote) && symbol.length > quote.length) {
        const base = symbol.slice(0, -quote.length)
        return `${base}/${quote}`
      }
    }
    
    return symbol
  }

  /**
   * Inicializa o autocomplete em um input
   */
  initAutocomplete(inputElement, onSelect) {
    // Criar container de sugestões
    const container = document.createElement('div')
    container.className = 'autocomplete-container'
    container.style.cssText = `
      position: absolute;
      background: var(--bg-secondary, #1a1f2e);
      border: 1px solid var(--border, rgba(255,255,255,0.1));
      border-radius: 8px;
      max-height: 300px;
      overflow-y: auto;
      z-index: 1000;
      display: none;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    `

    // Inserir após o input
    inputElement.parentElement.style.position = 'relative'
    inputElement.parentElement.appendChild(container)

    // Adicionar validação visual
    const validationIcon = document.createElement('span')
    validationIcon.className = 'validation-icon'
    validationIcon.style.cssText = `
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 18px;
      pointer-events: none;
    `
    inputElement.parentElement.appendChild(validationIcon)

    let debounceTimer = null

    // Evento de input
    inputElement.addEventListener('input', async (e) => {
      const value = e.target.value.trim()
      
      if (!value) {
        container.style.display = 'none'
        validationIcon.textContent = ''
        return
      }

      // Debounce
      clearTimeout(debounceTimer)
      debounceTimer = setTimeout(async () => {
        await this.loadAllSymbols()
        const suggestions = this.filterSymbols(value)
        
        if (suggestions.length > 0) {
          container.innerHTML = suggestions.map(symbol => `
            <div class="autocomplete-item" data-symbol="${symbol}" style="
              padding: 12px;
              cursor: pointer;
              border-bottom: 1px solid var(--border, rgba(255,255,255,0.05));
              transition: background 0.2s;
              color: var(--text-primary, #f5f5f5);
            ">
              <div style="font-weight: 600;">${this.formatSymbol(symbol)}</div>
              <div style="font-size: 11px; color: var(--text-secondary, #a0aec0);">${symbol}</div>
            </div>
          `).join('')
          
          container.style.display = 'block'
          container.style.width = inputElement.offsetWidth + 'px'
          
          // Adicionar hover effect
          container.querySelectorAll('.autocomplete-item').forEach(item => {
            item.addEventListener('mouseenter', () => {
              item.style.background = 'rgba(59, 130, 246, 0.1)'
            })
            item.addEventListener('mouseleave', () => {
              item.style.background = 'transparent'
            })
            item.addEventListener('click', () => {
              const symbol = item.dataset.symbol
              inputElement.value = symbol
              container.style.display = 'none'
              validationIcon.textContent = '✓'
              validationIcon.style.color = 'var(--success, #10b981)'
              if (onSelect) onSelect(symbol)
            })
          })
        } else {
          container.style.display = 'none'
        }
      }, 300)
    })

    // Fechar ao clicar fora
    document.addEventListener('click', (e) => {
      if (!inputElement.contains(e.target) && !container.contains(e.target)) {
        container.style.display = 'none'
      }
    })

    // Validação ao perder foco
    inputElement.addEventListener('blur', async () => {
      setTimeout(async () => {
        const value = inputElement.value.trim()
        if (value) {
          validationIcon.textContent = '⏳'
          validationIcon.style.color = 'var(--text-secondary, #a0aec0)'
          
          const result = await this.validateSymbol(value)
          if (result.valid) {
            validationIcon.textContent = '✓'
            validationIcon.style.color = 'var(--success, #10b981)'
          } else {
            validationIcon.textContent = '✕'
            validationIcon.style.color = 'var(--danger, #ef4444)'
            
            // Mostrar mensagem de erro
            if (window.showToast) {
              window.showToast(`Ativo "${value}" não encontrado na Binance. ${result.message || ''}`, 'error')
            }
          }
        }
      }, 200)
    })
  }
}

// Exportar globalmente
window.AssetAutocomplete = AssetAutocomplete
