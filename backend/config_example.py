# Exemplo de configuração para o projeto
# Copie este arquivo para .env e configure suas credenciais

# Configurações do Flask
FLASK_ENV=development
FLASK_SECRET_KEY=dev-secret-key-change-in-production
JWT_SECRET_KEY=jwt-secret-key-change-in-production

# Configurações do Supabase (substitua pelos seus valores)
SUPABASE_URL=your-supabase-url-here
SUPABASE_ANON_KEY=your-supabase-anon-key-here

# Configurações de CORS (opcional)
CORS_ORIGINS=*
