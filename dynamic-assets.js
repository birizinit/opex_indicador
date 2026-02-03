// Dynamic Assets Manager
// Loads client assets and updates market overview in real-time

class DynamicAssetsManager {
  constructor() {
    this.assets = [];
    this.prices = {};
    this.updateInterval = null;
    this.updateFrequency = 30000; // 30 seconds
  }

  async init() {
    try {
      console.log('[DynamicAssets] Inicializando...');
      
      // Carregar ativos do cliente
      await this.loadClientAssets();
      
      // Atualizar preços inicialmente
      await this.updateAllPrices();
      
      // Renderizar na UI
      this.renderMarketOverview();
      
      // Iniciar atualização automática
      this.startAutoUpdate();
      
      console.log('[DynamicAssets] Inicializado com sucesso');
    } catch (error) {
      console.error('[DynamicAssets] Erro ao inicializar:', error);
    }
  }

  async loadClientAssets() {
    try {
      const response = await window.apiClient.getClientAssets();
      this.assets = (response.assets || []).filter(asset => asset.is_active !== false);
      
      console.log('[DynamicAssets] Ativos carregados:', this.assets);
      
      return this.assets;
    } catch (error) {
      console.error('[DynamicAssets] Erro ao carregar ativos:', error);
      // Fallback para ativos padrão se falhar
      this.assets = [
        { asset_symbol: 'BTCUSDT', display_name: 'Bitcoin' },
        { asset_symbol: 'ETHUSDT', display_name: 'Ethereum' },
        { asset_symbol: 'BNBUSDT', display_name: 'Binance Coin' }
      ];
      return this.assets;
    }
  }

  async updateAllPrices() {
    if (this.assets.length === 0) return;

    console.log('[DynamicAssets] Atualizando preços...');

    // Atualizar preços em paralelo
    const pricePromises = this.assets.map(asset => this.updateAssetPrice(asset.asset_symbol));
    
    try {
      await Promise.allSettled(pricePromises);
      console.log('[DynamicAssets] Preços atualizados:', this.prices);
    } catch (error) {
      console.error('[DynamicAssets] Erro ao atualizar preços:', error);
    }
  }

  async updateAssetPrice(symbol) {
    try {
      // Buscar preço atual
      const price = await BinanceAPI.getCurrentPrice(symbol);
      
      // Calcular variação (simulado - em produção viria da API 24h ticker)
      const oldPrice = this.prices[symbol]?.price || price;
      const change = ((price - oldPrice) / oldPrice) * 100;
      
      this.prices[symbol] = {
        price: price,
        change: change,
        lastUpdate: Date.now()
      };
      
      return this.prices[symbol];
    } catch (error) {
      console.error(`[DynamicAssets] Erro ao atualizar preço de ${symbol}:`, error);
      // Manter preço anterior se houver erro
      return this.prices[symbol] || { price: 0, change: 0, lastUpdate: Date.now() };
    }
  }

  formatPrice(price, symbol) {
    // Formatação inteligente baseada no valor
    if (price >= 1000) {
      return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    } else if (price >= 1) {
      return `$${price.toFixed(2)}`;
    } else if (price >= 0.01) {
      return `$${price.toFixed(4)}`;
    } else {
      return `$${price.toFixed(6)}`;
    }
  }

  formatChange(change) {
    const sign = change >= 0 ? '+' : '';
    return `${sign}${change.toFixed(2)}%`;
  }

  renderMarketOverview() {
    const marketOverview = document.getElementById('marketOverview');
    if (!marketOverview) {
      console.warn('[DynamicAssets] Elemento #marketOverview não encontrado');
      return;
    }

    if (this.assets.length === 0) {
      marketOverview.innerHTML = '<div class="empty-state">Nenhum ativo configurado</div>';
      return;
    }

    marketOverview.innerHTML = this.assets.map(asset => {
      const priceData = this.prices[asset.asset_symbol] || { price: 0, change: 0 };
      const changeClass = priceData.change >= 0 ? 'positive' : 'negative';
      
      return `
        <div class="market-item">
          <div class="market-info">
            <span class="market-symbol">${asset.display_name || asset.asset_symbol}</span>
            <span class="market-change ${changeClass}">${this.formatChange(priceData.change)}</span>
          </div>
          <div class="market-price">${this.formatPrice(priceData.price, asset.asset_symbol)}</div>
        </div>
      `;
    }).join('');

    console.log('[DynamicAssets] UI atualizada com', this.assets.length, 'ativos');
  }

  startAutoUpdate() {
    // Limpar intervalo anterior se existir
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }

    // Atualizar a cada 30 segundos
    this.updateInterval = setInterval(async () => {
      await this.updateAllPrices();
      this.renderMarketOverview();
    }, this.updateFrequency);

    console.log('[DynamicAssets] Atualização automática iniciada (a cada 30s)');
  }

  stopAutoUpdate() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
      console.log('[DynamicAssets] Atualização automática pausada');
    }
  }

  async reload() {
    console.log('[DynamicAssets] Recarregando ativos...');
    await this.loadClientAssets();
    await this.updateAllPrices();
    this.renderMarketOverview();
  }
}

// Instância global
window.dynamicAssetsManager = new DynamicAssetsManager();

// Auto-inicializar quando o DOM estiver pronto
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    // Aguardar um pouco para garantir que a customização foi carregada
    setTimeout(() => {
      window.dynamicAssetsManager.init();
    }, 500);
  });
} else {
  setTimeout(() => {
    window.dynamicAssetsManager.init();
  }, 500);
}
