// Login Page Customization Loader
// Loads and applies branding customizations on login pages

class LoginCustomization {
  constructor() {
    this.customization = null;
  }

  async load(clientId = null) {
    try {
      console.log('[LoginCustomization] Carregando personalizações...');
      
      // Se não tiver clientId, tentar pegar do localStorage (se já logou antes)
      if (!clientId) {
        clientId = localStorage.getItem('last_client_id');
      }
      
      // Tentar buscar customização pública (sem autenticação)
      // Isso permitirá mostrar logo e nome mesmo antes do login
      if (clientId) {
        const response = await fetch(`/api/client/customization/public/${clientId}`);
        if (response.ok) {
          this.customization = await response.json();
          this.applyAll();
          return this.customization;
        }
      }
      
      // Fallback: tentar buscar qualquer customização disponível
      // (útil se houver apenas um cliente no sistema)
      const fallbackResponse = await fetch('/api/client/customization/default');
      if (fallbackResponse.ok) {
        this.customization = await fallbackResponse.json();
        this.applyAll();
        return this.customization;
      }
      
      console.log('[LoginCustomization] Nenhuma personalização encontrada, usando padrão');
      return null;
    } catch (error) {
      console.error('[LoginCustomization] Erro ao carregar:', error);
      return null;
    }
  }

  applyAll() {
    if (!this.customization) return;

    this.applyLogo();
    this.applyTitle();
    this.applyColors();
    this.applyFavicon();
    
    console.log('[LoginCustomization] Personalizações aplicadas');
  }

  applyLogo() {
    if (!this.customization?.logo_url) return;

    const logoImg = document.querySelector('.logo img');
    if (logoImg) {
      logoImg.src = this.customization.logo_url;
      logoImg.alt = this.customization.company_name_display || 'Logo';
      console.log('[LoginCustomization] Logo aplicado');
    }
  }

  applyTitle() {
    const title = this.customization?.custom_title || this.customization?.company_name_display;
    
    if (!title) return;

    // Atualizar título da página
    document.title = title;

    // Atualizar título do painel se existir
    const h1 = document.querySelector('.login-card h1');
    if (h1) {
      // Atualizar o título para todas as páginas de login
      h1.textContent = title;
    }

    console.log('[LoginCustomization] Título aplicado:', title);
  }

  applyColors() {
    if (!this.customization) return;

    const root = document.documentElement;
    
    if (this.customization.primary_color) {
      root.style.setProperty('--color-primary', this.customization.primary_color);
    }
    if (this.customization.secondary_color) {
      root.style.setProperty('--color-secondary', this.customization.secondary_color);
    }
    if (this.customization.background_color) {
      root.style.setProperty('--color-background', this.customization.background_color);
    }
    if (this.customization.text_color) {
      root.style.setProperty('--color-text', this.customization.text_color);
    }

    console.log('[LoginCustomization] Cores aplicadas');
  }

  applyFavicon() {
    if (!this.customization?.favicon_url) return;

    let faviconLink = document.querySelector("link[rel='icon']");
    
    if (!faviconLink) {
      faviconLink = document.createElement('link');
      faviconLink.rel = 'icon';
      document.head.appendChild(faviconLink);
    }
    
    faviconLink.href = this.customization.favicon_url;
    
    console.log('[LoginCustomization] Favicon aplicado');
  }
}

// Instância global
window.loginCustomization = new LoginCustomization();

// Auto-carregar ao carregar a página
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.loginCustomization.load();
  });
} else {
  window.loginCustomization.load();
}
