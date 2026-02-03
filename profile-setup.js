/**
 * Profile Setup - Seleção de Perfil do Investidor
 * Executado após o login, antes de acessar o dashboard
 */

// Verificar se usuário está autenticado
const accessToken = localStorage.getItem('access_token')
if (!accessToken) {
    window.location.href = 'login.html'
}

// Função para mostrar toast
function showToast(message, type = 'info') {
    const toast = document.createElement('div')
    toast.className = `toast toast-${type}`
    toast.innerHTML = `
        <div class="toast-content">
            <span class="toast-icon">${type === 'success' ? '✓' : type === 'error' ? '✕' : type === 'warning' ? '⚠' : 'ℹ'}</span>
            <span class="toast-message">${message}</span>
        </div>
    `
    document.body.appendChild(toast)

    setTimeout(() => toast.classList.add('toast-show'), 10)

    setTimeout(() => {
        toast.classList.remove('toast-show')
        setTimeout(() => toast.remove(), 300)
    }, 3000)
}

// Selecionar perfil
function selectProfile(profileType) {
    // Validar perfil
    const validProfiles = ['conservador', 'moderado', 'agressivo']
    if (!validProfiles.includes(profileType)) {
        showToast('Perfil inválido!', 'error')
        return
    }

    // Animação de seleção
    const cards = document.querySelectorAll('.profile-card')
    cards.forEach(card => {
        if (card.dataset.profile === profileType) {
            card.style.transform = 'scale(1.05)'
            card.style.borderColor = 'var(--success)'
        } else {
            card.style.opacity = '0.5'
        }
    })

    // Salvar no localStorage
    localStorage.setItem('investor_profile', profileType)

    // Nomes amigáveis
    const profileNames = {
        conservador: 'Conservador 🛡️',
        moderado: 'Moderado ⚖️',
        agressivo: 'Arrojado ⚡'
    }

    showToast(`Perfil ${profileNames[profileType]} selecionado!`, 'success')

    // Redirecionar para dashboard após 1s
    setTimeout(() => {
        window.location.href = 'index.html'
    }, 1000)
}

// Pular setup (usar moderado como padrão)
function skipSetup() {
    localStorage.setItem('investor_profile', 'moderado')
    showToast('Usando perfil Moderado (padrão)', 'info')
    
    setTimeout(() => {
        window.location.href = 'index.html'
    }, 800)
}

// Aplicar tema customizado (se existir)
function applyCustomTheme() {
    const clientThemeStr = localStorage.getItem('client_theme')
    const legacyThemeStr = localStorage.getItem('theme')
    const theme = clientThemeStr ? JSON.parse(clientThemeStr) : legacyThemeStr ? JSON.parse(legacyThemeStr) : {}

    if (Object.keys(theme).length > 0) {
        const root = document.documentElement

        // Backend keys
        if (theme.primary_color) {
            root.style.setProperty('--accent', theme.primary_color)
            root.style.setProperty('--accent-hover', theme.secondary_color || theme.primary_color)
        }
        if (theme.accent_color) root.style.setProperty('--success', theme.accent_color)
        if (theme.text_color) root.style.setProperty('--text-primary', theme.text_color)

        // Legacy keys
        if (theme.primary) {
            root.style.setProperty('--accent', theme.primary)
            root.style.setProperty('--accent-hover', theme.secondary || theme.primary)
        }
        if (theme.success) root.style.setProperty('--success', theme.success)
        if (theme.danger) root.style.setProperty('--danger', theme.danger)
        if (theme.bg) root.style.setProperty('--bg-primary', theme.bg)
        if (theme.text) root.style.setProperty('--text-primary', theme.text)
    }
}

// Aplicar tema ao carregar
applyCustomTheme()

console.log('🎯 Profile Setup carregado. Aguardando seleção do usuário...')
