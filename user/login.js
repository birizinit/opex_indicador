// Login específico para usuários finais (token)
document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('endUserLoginForm');
    const tokenInput = document.getElementById('token');
    
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const token = tokenInput.value.trim();
        
        if (!token) {
            showError('Por favor, insira seu token de acesso');
            return;
        }
        
        // Get button reference before try block
        const submitBtn = form.querySelector('.btn-login');
        const originalText = submitBtn.textContent;
        
        try {
            // Mostrar loading
            submitBtn.textContent = 'Verificando token...';
            submitBtn.disabled = true;
            
            // Fazer login com token usando api-client.js
            const data = await window.apiClient.loginToken(token);
            
            // Verificar se já tem perfil de investidor salvo
            const savedProfile = localStorage.getItem('investor_profile');
            
            if (!savedProfile) {
                // Primeira vez ou após logout: redirecionar para setup de perfil
                window.location.href = '/profile-setup.html';
            } else {
                // Já tem perfil: ir direto para dashboard
                window.location.href = '/index.html';
            }
            
        } catch (error) {
            console.error('Erro no login:', error);
            showError(error.message || 'Erro de conexão. Tente novamente.');
        } finally {
            // Restaurar botão
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    });
    
    function showError(message) {
        // Remover mensagens de erro existentes
        const existingError = document.querySelector('.error-message');
        if (existingError) {
            existingError.remove();
        }
        
        // Criar nova mensagem de erro
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.textContent = message;
        errorDiv.style.cssText = `
            background: rgba(255, 59, 48, 0.1);
            border: 1px solid rgba(255, 59, 48, 0.3);
            color: #ff3b30;
            padding: 12px;
            border-radius: 6px;
            margin-bottom: 1rem;
            text-align: center;
            font-size: 0.9rem;
        `;
        
        form.insertBefore(errorDiv, form.firstChild);
        
        // Remover após 5 segundos
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.remove();
            }
        }, 5000);
    }
    
    // Auto-focus no campo de token
    tokenInput.focus();
});
