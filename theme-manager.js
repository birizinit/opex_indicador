/**
 * Theme Manager - Aplica temas dinâmicos do cliente White Label
 * Usa CSS Variables para customização em tempo real
 */

class ThemeManager {
  constructor() {
    this.defaultTheme = {
      primary_color: '#6366f1',
      secondary_color: '#8b5cf6',
      success_color: '#10b981',
      danger_color: '#ef4444',
      background_color: '#0f172a',
      text_color: '#f8fafc',
      sidebar_color: '#1e293b',
      accent_color: '#3b82f6'
    }
  }

  /**
   * Aplica tema do cliente
   */
  applyTheme(customization) {
    const root = document.documentElement

    // Aplicar cores
    root.style.setProperty('--primary-color', customization.primary_color || this.defaultTheme.primary_color)
    root.style.setProperty('--secondary-color', customization.secondary_color || this.defaultTheme.secondary_color)
    root.style.setProperty('--success-color', customization.success_color || this.defaultTheme.success_color)
    root.style.setProperty('--danger-color', customization.danger_color || this.defaultTheme.danger_color)
    root.style.setProperty('--background-color', customization.background_color || this.defaultTheme.background_color)
    root.style.setProperty('--text-color', customization.text_color || this.defaultTheme.text_color)
    root.style.setProperty('--sidebar-color', customization.sidebar_color || this.defaultTheme.sidebar_color)
    root.style.setProperty('--accent-color', customization.accent_color || this.defaultTheme.accent_color)

    // Atualizar logo se disponível
    if (customization.logo_url) {
      this.updateLogo(customization.logo_url)
    }

    // Atualizar favicon se disponível
    if (customization.favicon_url) {
      this.updateFavicon(customization.favicon_url)
    }

    // Atualizar nome da empresa no título
    if (customization.company_name_display) {
      document.title = customization.company_name_display
      this.updateCompanyName(customization.company_name_display)
    }

    // Aplicar CSS customizado
    if (customization.custom_css) {
      this.applyCustomCSS(customization.custom_css)
    }

    console.log('[ThemeManager] Tema aplicado com sucesso')
  }

  /**
   * Atualiza logo na página
   */
  updateLogo(logoUrl) {
    const logoElements = document.querySelectorAll('.logo-img, .brand-logo')
    logoElements.forEach(el => {
      if (el.tagName === 'IMG') {
        el.src = logoUrl
      } else {
        el.style.backgroundImage = `url(${logoUrl})`
      }
    })
  }

  /**
   * Atualiza favicon
   */
  updateFavicon(faviconUrl) {
    let link = document.querySelector("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = faviconUrl
  }

  /**
   * Atualiza nome da empresa em elementos específicos
   */
  updateCompanyName(companyName) {
    const brandElements = document.querySelectorAll('.company-name, .brand-name')
    brandElements.forEach(el => {
      el.textContent = companyName
    })
  }

  /**
   * Aplica CSS customizado
   */
  applyCustomCSS(customCSS) {
    let styleElement = document.getElementById('custom-theme-css')
    
    if (!styleElement) {
      styleElement = document.createElement('style')
      styleElement.id = 'custom-theme-css'
      document.head.appendChild(styleElement)
    }
    
    styleElement.textContent = customCSS
  }

  /**
   * Carrega tema do localStorage
   */
  loadSavedTheme() {
    const savedCustomization = localStorage.getItem('client_customization')
    if (savedCustomization) {
      try {
        const customization = JSON.parse(savedCustomization)
        this.applyTheme(customization)
        return true
      } catch (error) {
        console.error('[ThemeManager] Erro ao carregar tema salvo:', error)
      }
    }
    return false
  }

  /**
   * Busca e aplica tema via API
   */
  async loadThemeFromAPI() {
    try {
      const data = await window.apiClient.getUserCustomization()
      
      if (data.customization) {
        // Salvar no localStorage
        localStorage.setItem('client_customization', JSON.stringify(data.customization))
        
        // Aplicar tema
        this.applyTheme(data.customization)
        
        // Atualizar iframe URL se disponível
        if (data.iframe_url) {
          localStorage.setItem('iframe_url', data.iframe_url)
        }
        
        return true
      }
    } catch (error) {
      console.error('[ThemeManager] Erro ao carregar tema da API:', error)
    }
    return false
  }

  /**
   * Reset para tema padrão
   */
  resetToDefault() {
    this.applyTheme(this.defaultTheme)
    localStorage.removeItem('client_customization')
  }

  /**
   * Inicialização automática
   */
  async init() {
    // Tentar carregar tema salvo primeiro (rápido)
    const hasSavedTheme = this.loadSavedTheme()
    
    // Se usuário está logado, buscar tema atualizado da API
    const isLoggedIn = localStorage.getItem('access_token')
    if (isLoggedIn) {
      await this.loadThemeFromAPI()
    } else if (!hasSavedTheme) {
      // Se não tem tema salvo e não está logado, usar padrão
      this.applyTheme(this.defaultTheme)
    }
  }
}

// Criar instância global
window.themeManager = new ThemeManager()

// Auto-inicializar quando o DOM carregar
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.themeManager.init()
  })
} else {
  window.themeManager.init()
}
