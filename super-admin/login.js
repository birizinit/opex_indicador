// Login específico para super admins
document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('superAdminLoginForm');
    const emailInput = document.getElementById('superadmin-email');
    const passwordInput = document.getElementById('superadmin-password');
    
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        
        if (!email || !password) {
            showError('Por favor, preencha todos os campos');
            return;
        }
        
        // Obter referência ao botão antes do try-catch
        const submitBtn = form.querySelector('.btn-login');
        const originalText = submitBtn.textContent;
        
        try {
            // Mostrar loading
            submitBtn.textContent = 'Verificando credenciais...';
            submitBtn.disabled = true;
            
            // Fazer login usando api-client.js
            const data = await window.apiClient.loginSuperAdmin(email, password);
            
            console.log('Login realizado com sucesso, redirecionando...');
            
            // Redirecionar para o painel super admin
            window.location.href = '/super_admin_panel/dashboard.html';
            
        } catch (error) {
            console.error('Erro no login:', error);
            showError(error.message || 'Erro de conexão. Tente novamente.');
            
            // Restaurar botão apenas em caso de erro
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
