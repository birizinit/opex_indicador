class BinanceAPI {
  static BASE_URL = "https://api.binance.com/api/v3"
  
  // Usar backend como proxy para evitar CORS
  static async getKlines(symbol, interval = "1h", limit = 100) {
    try {
      // Garantir que o símbolo está no formato correto (sem barra)
      const cleanSymbol = symbol.replace('/', '').toUpperCase()
      
      // Usar API do backend como proxy
      const url = `/api/signals/binance/klines?symbol=${encodeURIComponent(cleanSymbol)}&interval=${interval}&limit=${limit}`
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token') || ''}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Erro desconhecido' }))
        const errorMessage = errorData.error || `Erro ${response.status}`
        
        // Tratamento específico para erro 451 (restrição geográfica)
        if (response.status === 500 && errorMessage.includes('451')) {
          throw new Error(
            '⚠️ A API da Binance está bloqueando requisições desta localização (erro 451). ' +
            'Isso pode ocorrer devido a restrições geográficas. Por favor, contate o suporte.'
          )
        }
        
        // Tratamento para erro de restrição geográfica no texto
        if (errorMessage.includes('bloqueando requisições') || errorMessage.includes('restrições geográficas')) {
          throw new Error(`⚠️ ${errorMessage}`)
        }
        
        throw new Error(`Erro ao buscar dados: ${errorMessage}`)
      }

      const data = await response.json()
      return data
    } catch (error) {
      console.error("[Binance API] Erro ao buscar klines:", error)
      throw error
    }
  }

  // Get current price
  static async getCurrentPrice(symbol) {
    try {
      // Garantir que o símbolo está no formato correto (sem barra)
      const cleanSymbol = symbol.replace('/', '').toUpperCase()
      
      // Usar API do backend como proxy
      const url = `/api/signals/binance/price?symbol=${encodeURIComponent(cleanSymbol)}`
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token') || ''}`,
          'Content-Type': 'application/json'
        }
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Erro desconhecido' }))
        const errorMessage = errorData.error || `Erro ${response.status}`
        
        // Tratamento específico para erro 451 (restrição geográfica)
        if (response.status === 500 && errorMessage.includes('451')) {
          throw new Error(
            '⚠️ A API da Binance está bloqueando requisições desta localização (erro 451). ' +
            'Isso pode ocorrer devido a restrições geográficas. Por favor, contate o suporte.'
          )
        }
        
        // Tratamento para erro de restrição geográfica no texto
        if (errorMessage.includes('bloqueando requisições') || errorMessage.includes('restrições geográficas')) {
          throw new Error(`⚠️ ${errorMessage}`)
        }
        
        throw new Error(`Erro ao buscar preço: ${errorMessage}`)
      }
      
      const data = await response.json()
      return Number.parseFloat(data.price)
    } catch (error) {
      console.error("[Binance API] Erro ao buscar preço:", error)
      throw error
    }
  }

  // Get 24h volume
  static async get24hVolume(symbol) {
    try {
      const url = `${this.BASE_URL}/ticker/24hr?symbol=${symbol}`
      const response = await fetch(url)
      const data = await response.json()
      return {
        volume: Number.parseFloat(data.volume),
        quoteVolume: Number.parseFloat(data.quoteVolume),
        priceChange: Number.parseFloat(data.priceChangePercent),
      }
    } catch (error) {
      console.error("[v0] Error fetching volume:", error)
      throw error
    }
  }
}

window.BinanceAPI = BinanceAPI
