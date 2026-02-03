// Client Customization Loader
// Loads and applies client-specific customizations to the frontend

class ClientCustomization {
  constructor() {
    this.customization = null;
    this.DEFAULT_LOGO_URL = 'https://lovely-heliotrope-90c026.netlify.app/logo-vision.png';
    this.defaultLabels = {
      rsi: 'RSI (Índice de Força Relativa)',
      macd: 'MACD',
      bollinger: 'Bandas de Bollinger',
      ema: 'Média Móvel Exponencial',
      fibonacci: 'Retração de Fibonacci',
      volume: 'Volume',
      support_resistance: 'Suporte e Resistência'
    };
  }

  async load() {
    try {
      console.log('[CLIENT-CUSTOM] 🚀 Iniciando carregamento de customização...')
      
      const apiClient = new APIClient();
      
      // Verificar role do usuário para usar o endpoint correto
      const userRole = localStorage.getItem('user_role');
      console.log('[CLIENT-CUSTOM] 🔍 Role do usuário:', userRole);
      
      let customizationData;
      
      // Se for client admin, usa o endpoint de client (mais completo)
      // Se for token_user, usa o endpoint de signals (específico para usuários finais)
      if (userRole === 'client' || userRole === 'client_admin') {
        console.log('[CLIENT-CUSTOM] 📡 Usando endpoint /client/customization (admin)');
        customizationData = await apiClient.request('/client/customization');
        this.customization = customizationData;
      } else {
        console.log('[CLIENT-CUSTOM] 📡 Usando endpoint /signals/customization (user)');
        const response = await apiClient.request('/signals/customization');
        // O endpoint /signals/customization retorna { customization: {...}, company_name: ..., iframe_url: ... }
        this.customization = response.customization;
        
        // Guardar também company_name e iframe_url para uso posterior
        if (response.company_name) {
          localStorage.setItem('company_name', response.company_name);
        }
        if (response.iframe_url) {
          localStorage.setItem('iframe_url', response.iframe_url);
        }
      }
      
      console.log('[CLIENT-CUSTOM] ✅ Customização carregada do servidor')
      console.log('[CLIENT-CUSTOM] Dados completos:', JSON.stringify(this.customization, null, 2))
      
      if (this.customization?.ui_visibility) {
        console.log('[CLIENT-CUSTOM] ✅ ui_visibility encontrado:', JSON.stringify(this.customization.ui_visibility, null, 2))
      } else {
        console.log('[CLIENT-CUSTOM] ⚠️ ui_visibility NÃO encontrado na resposta!')
      }
      
      // Store in localStorage for button-style-loader
      localStorage.setItem('clientCustomization', JSON.stringify(this.customization));
      
      // Apply customizations
      this.applyAll();
      
      // Dispatch event for button style loader
      window.dispatchEvent(new CustomEvent('customizationLoaded', { detail: this.customization }));
      
      return this.customization;
    } catch (error) {
      console.error('[CLIENT-CUSTOM] ❌ Falha ao carregar customização:', error);
      console.error('[CLIENT-CUSTOM] Stack:', error.stack)
      // Continue with defaults
      return null;
    }
  }

  applyAll() {
    if (!this.customization) return;

    this.applyLogo();
    this.applyTitle();
    this.applyColors();
    this.applyFavicon();
    this.applyButtonTexts();
    this.applyButtonStyle();
    this.applyUIVisibility();
    this.applyBankrollVisibility();
    // Analysis labels are applied on-demand when displaying signals
  }

  applyLogo() {
    const logoUrl = (this.customization?.logo_url || '').trim() || this.DEFAULT_LOGO_URL;

    // 1) Caso do index.html atual: existe uma <img class="logo-img"> dentro de .header-logo
    //    (antes a logo era fixa). Aqui a gente substitui o src pelo logo do cliente.
    const existingImg = document.querySelector('.header-logo .logo-img, .logo-section img.logo-img');
    if (existingImg) {
      existingImg.src = logoUrl;
      existingImg.alt = this.customization.company_name_display || 'Logo';
      return;
    }

    // 2) Fallback: layouts que usam .logo-text (mais antigos)
    const logoSection = document.querySelector('.logo-section');
    if (!logoSection) return;

    // Create or update logo image
    let logoImg = logoSection.querySelector('.custom-logo');
    if (!logoImg) {
      logoImg = document.createElement('img');
      logoImg.className = 'custom-logo';
      logoImg.style.maxWidth = '180px';
      logoImg.style.maxHeight = '60px';
      logoImg.style.marginBottom = '0.5rem';
      logoImg.style.objectFit = 'contain';

      // Insert before logo text (se existir)
      const logoText = logoSection.querySelector('.logo-text');
      if (logoText) {
        logoSection.insertBefore(logoImg, logoText);
      } else {
        logoSection.insertBefore(logoImg, logoSection.firstChild);
      }
    }

    logoImg.src = logoUrl;
    logoImg.alt = this.customization.company_name_display || 'Logo';

    // Optionally hide the default text logo
    const logoTextH1 = logoSection.querySelector('.logo-text h1');
    if (logoTextH1) {
      logoTextH1.style.display = 'none';
    }
  }

  applyTitle() {
    const title = this.customization?.custom_title || this.customization?.company_name_display;
    
    if (!title) return;

    // Update page title
    document.title = title;

    // Update logo text if no custom logo
    if (!this.customization?.logo_url) {
      const logoText = document.querySelector('.logo-text h1');
      if (logoText) {
        logoText.textContent = title;
      }
    }

    // Update subtitle if exists
    const subtitle = document.querySelector('.logo-text p');
    if (subtitle && this.customization?.company_name_display) {
      subtitle.textContent = this.customization.company_name_display;
    }
  }

  applyColors() {
    if (!this.customization) return;

    const root = document.documentElement;
    const colorMappings = {
      primary_color: '--color-primary',
      secondary_color: '--color-secondary',
      success_color: '--color-success',
      danger_color: '--color-danger',
      background_color: '--color-background',
      text_color: '--color-text',
      sidebar_color: '--color-sidebar',
      accent_color: '--color-accent'
    };

    Object.entries(colorMappings).forEach(([key, cssVar]) => {
      if (this.customization[key]) {
        root.style.setProperty(cssVar, this.customization[key]);
      }
    });

    // Apply custom CSS if provided
    if (this.customization.custom_css) {
      let styleElement = document.getElementById('custom-client-css');
      if (!styleElement) {
        styleElement = document.createElement('style');
        styleElement.id = 'custom-client-css';
        document.head.appendChild(styleElement);
      }
      styleElement.textContent = this.customization.custom_css;
    }
  }

  applyBankrollVisibility() {
    const hideBankroll = this.customization?.hide_bankroll_management;
    
    if (!hideBankroll) return;

    // Hide the bankroll management section
    const bankrollSection = document.querySelector('.section:has(h3)');
    const sections = document.querySelectorAll('.section');
    
    sections.forEach(section => {
      const heading = section.querySelector('h3');
      if (heading && heading.textContent.includes('Gestão de Banca')) {
        section.style.display = 'none';
      }
    });

    // Also hide projection section if bankroll is hidden
    sections.forEach(section => {
      const heading = section.querySelector('h3');
      if (heading && heading.textContent.includes('Projeção de Resultados')) {
        section.style.display = 'none';
      }
    });
  }

  getAnalysisLabel(key) {
    // Return custom label if defined, otherwise return default
    const customLabels = this.customization?.analysis_labels || {};
    return customLabels[key] || this.defaultLabels[key] || key;
  }

  getCustomLabels() {
    return this.customization?.analysis_labels || {};
  }

  isLoaded() {
    return this.customization !== null;
  }

  applyFavicon() {
    if (!this.customization?.favicon_url) return;

    // Update or create favicon link
    let faviconLink = document.querySelector("link[rel='icon']");
    
    if (!faviconLink) {
      faviconLink = document.createElement('link');
      faviconLink.rel = 'icon';
      document.head.appendChild(faviconLink);
    }
    
    faviconLink.href = this.customization.favicon_url;
    
    console.log('[Customization] Favicon aplicado:', this.customization.favicon_url);
  }

  applyButtonTexts() {
    const buttonTexts = this.customization?.button_texts;
    if (!buttonTexts) return;

    // Aplicar texto do botão principal
    if (buttonTexts.generate) {
      const generateBtn = document.getElementById('generateText');
      if (generateBtn) {
        generateBtn.textContent = buttonTexts.generate;
      }
    }

    // Aplicar disclaimer personalizado
    if (buttonTexts.disclaimer) {
      const disclaimerElements = document.querySelectorAll('.warning-box, .disclaimer-text');
      disclaimerElements.forEach(el => {
        if (el.querySelector('strong')) {
          // Manter o "Atenção:" mas trocar o resto
          const strong = el.querySelector('strong');
          el.innerHTML = strong.outerHTML + ' ' + buttonTexts.disclaimer;
        } else {
          el.textContent = buttonTexts.disclaimer;
        }
      });
    }

    console.log('[Customization] Textos dos botões aplicados');
  }

  applyButtonStyle() {
    const buttonStyle = this.customization?.button_style;
    
    if (!buttonStyle) {
      console.log('[CLIENT-CUSTOM] ⚠️ button_style não encontrado, usando padrão');
      return;
    }

    console.log('[CLIENT-CUSTOM] ✅ Aplicando estilo do botão:', buttonStyle);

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

    // Merge with defaults
    const s = { ...defaultButtonStyle, ...buttonStyle };

    // Wait for button to be available
    const button = document.getElementById('generateBtn');
    if (!button) {
      console.warn('[CLIENT-CUSTOM] Botão de análise não encontrado, tentando novamente...');
      setTimeout(() => this.applyButtonStyle(), 100);
      return;
    }

    // Create dynamic style element
    let styleEl = document.getElementById('custom-button-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'custom-button-style';
      document.head.appendChild(styleEl);
    }

    // Calculate shadow opacity for hover
    const shadowOpacity = Math.round((s.hoverShadow / 100) * 255).toString(16).padStart(2, '0');

    // Generate CSS
    styleEl.textContent = `
      #generateBtn.primary-btn {
        height: ${s.height}px !important;
        border-radius: ${s.borderRadius}px !important;
        font-size: ${s.fontSize}px !important;
        font-weight: ${s.fontWeight} !important;
        background: linear-gradient(${s.gradientAngle}deg, ${s.bgStart} 0%, ${s.bgEnd} 100%) !important;
        color: ${s.textColor} !important;
        box-shadow: 0 4px 15px ${s.shadowColor}4D !important;
      }
      
      #generateBtn.primary-btn:hover:not(:disabled) {
        background: linear-gradient(${s.gradientAngle}deg, ${s.hoverStart} 0%, ${s.hoverEnd} 100%) !important;
        box-shadow: 0 6px 25px ${s.shadowColor}${shadowOpacity} !important;
      }
      
      #generateBtn.primary-btn:disabled {
        opacity: 0.5 !important;
      }
    `;

    console.log('[CLIENT-CUSTOM] ✅ Estilo do botão aplicado com sucesso');
  }

  applyUIVisibility() {
    const uiVisibility = this.customization?.ui_visibility;
    
    console.log("[CLIENT-CUSTOM] 🔍 Aplicando visibilidade da UI")
    console.log("[CLIENT-CUSTOM] ui_visibility recebido:", JSON.stringify(uiVisibility, null, 2))
    
    if (!uiVisibility) {
      console.log("[CLIENT-CUSTOM] ⚠️ ui_visibility não encontrado, usando padrão (tudo visível)")
      return;
    }

    // Controlar visibilidade de estatísticas
    if (uiVisibility.show_stats === false) {
      console.log("[CLIENT-CUSTOM] 🙈 Ocultando seção de estatísticas")
      const statsSection = document.querySelector('.section:has(#analysesToday)');
      if (statsSection) {
        statsSection.style.display = 'none';
      } else {
        console.log("[CLIENT-CUSTOM] ⚠️ Seção de estatísticas não encontrada no DOM")
      }
    } else {
      console.log("[CLIENT-CUSTOM] 👁️ Seção de estatísticas visível")
    }

    // Controlar visibilidade do mercado em tempo real
    if (uiVisibility.show_markets === false) {
      console.log("[CLIENT-CUSTOM] 🙈 Ocultando mercado em tempo real")
      const marketSection = document.querySelector('.section:has(#marketOverview)');
      if (marketSection) {
        marketSection.style.display = 'none';
      } else {
        console.log("[CLIENT-CUSTOM] ⚠️ Seção de mercado não encontrada no DOM")
      }
    } else {
      console.log("[CLIENT-CUSTOM] 👁️ Seção de mercado visível")
    }

    // Controlar visibilidade de gestão de banca
    if (uiVisibility.show_bankroll === false || this.customization?.hide_bankroll_management) {
      console.log("[CLIENT-CUSTOM] 🙈 Ocultando gestão de banca")
      const bankrollSections = document.querySelectorAll('.section');
      let found = false;
      bankrollSections.forEach(section => {
        const heading = section.querySelector('h3');
        if (heading && (heading.textContent.includes('Gestão de Banca') || heading.textContent.includes('Projeção'))) {
          section.style.display = 'none';
          found = true;
        }
      });
      if (!found) {
        console.log("[CLIENT-CUSTOM] ⚠️ Seções de gestão de banca não encontradas no DOM")
      }
    } else {
      console.log("[CLIENT-CUSTOM] 👁️ Seção de gestão de banca visível")
    }

    // Controlar visibilidade do Glossário
    if (uiVisibility.show_glossary === false) {
      console.log("[CLIENT-CUSTOM] 🙈 Ocultando botão do Glossário")
      const glossaryBtn = document.getElementById('glossaryBtn');
      if (glossaryBtn) {
        glossaryBtn.style.display = 'none';
      } else {
        console.log("[CLIENT-CUSTOM] ⚠️ Botão do Glossário não encontrado no DOM")
      }
    } else {
      console.log("[CLIENT-CUSTOM] 👁️ Botão do Glossário visível")
    }

    // Controlar visibilidade do FAQ
    if (uiVisibility.show_faq === false) {
      console.log("[CLIENT-CUSTOM] 🙈 Ocultando botão do FAQ")
      const faqBtn = document.getElementById('faqBtn');
      if (faqBtn) {
        faqBtn.style.display = 'none';
      } else {
        console.log("[CLIENT-CUSTOM] ⚠️ Botão do FAQ não encontrado no DOM")
      }
    } else {
      console.log("[CLIENT-CUSTOM] 👁️ Botão do FAQ visível")
    }

    console.log('[CLIENT-CUSTOM] ✅ Visibilidade da UI aplicada:', uiVisibility);
  }

  getCustomLinks() {
    return this.customization?.custom_links || {};
  }
}

// Global instance
window.clientCustomization = new ClientCustomization();

// Auto-load on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.clientCustomization.load();
  });
} else {
  window.clientCustomization.load();
}
