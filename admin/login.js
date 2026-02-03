// Login específico para clientes/experts
document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('clientLoginForm');
    const emailInput = document.getElementById('client-email');
    const passwordInput = document.getElementById('client-password');
    
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        
        if (!email || !password) {
            showError('Por favor, preencha todos os campos');
            return;
        }
        
        // Get button reference before try block
        const submitBtn = form.querySelector('.btn-login');
        const originalText = submitBtn.textContent;
        
        try {
            // Mostrar loading
            submitBtn.textContent = 'Entrando...';
            submitBtn.disabled = true;
            
            // Fazer login usando api-client.js
            const data = await window.apiClient.loginClient(email, password);
            
            // Admin vai direto para painel (não precisa de perfil de investidor)
            // Mas se quiser acessar o dashboard de trading, precisará escolher perfil
            window.location.href = '/admin.html';
            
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
    
    // Auto-focus no campo de email
    emailInput.focus();
});
