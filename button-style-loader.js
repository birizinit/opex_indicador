// Button Style Customization Loader
// Carrega e aplica estilos customizados do botão de análise

(function() {
  'use strict';
  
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
  
  // Function to apply button styles
  function applyButtonStyle(style) {
    const button = document.getElementById('generateBtn');
    
    if (!button) {
      console.warn('Generate button not found, retrying...');
      setTimeout(() => applyButtonStyle(style), 100);
      return;
    }
    
    // Merge with defaults
    const s = { ...defaultButtonStyle, ...style };
    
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
    
    console.log('✅ Custom button style applied:', s);
  }
  
  // Load button style from customization
  async function loadButtonStyle() {
    try {
      // Try to get from client-customization.js if available
      if (window.clientCustomization && window.clientCustomization.button_style) {
        applyButtonStyle(window.clientCustomization.button_style);
        return;
      }
      
      // Try to get from localStorage (cached customization)
      const cachedCustomization = localStorage.getItem('clientCustomization');
      if (cachedCustomization) {
        try {
          const customization = JSON.parse(cachedCustomization);
          if (customization.button_style) {
            applyButtonStyle(customization.button_style);
            return;
          }
        } catch (e) {
          console.warn('Failed to parse cached customization:', e);
        }
      }
      
      // Fallback: apply default style
      console.log('No custom button style found, using defaults');
      applyButtonStyle(defaultButtonStyle);
      
    } catch (error) {
      console.error('Error loading button style:', error);
      applyButtonStyle(defaultButtonStyle);
    }
  }
  
  // Wait for DOM to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadButtonStyle);
  } else {
    loadButtonStyle();
  }
  
  // Listen for customization updates
  window.addEventListener('customizationLoaded', (event) => {
    if (event.detail && event.detail.button_style) {
      console.log('Customization updated, reapplying button style');
      applyButtonStyle(event.detail.button_style);
    }
  });
  
})();
