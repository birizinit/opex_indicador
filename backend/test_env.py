#!/usr/bin/env python3
"""
Script para testar as variáveis de ambiente
"""

import os
from dotenv import load_dotenv

# Carregar variáveis de ambiente
load_dotenv()

def test_environment():
    """Testa se as variáveis de ambiente estão configuradas"""
    print("Testando variaveis de ambiente...")
    print("=" * 40)
    
    # Verificar variáveis do Flask
    flask_env = os.getenv('FLASK_ENV')
    flask_secret = os.getenv('FLASK_SECRET_KEY')
    jwt_secret = os.getenv('JWT_SECRET_KEY')
    
    print(f"FLASK_ENV: {'OK' if flask_env else 'FALTANDO'}")
    print(f"FLASK_SECRET_KEY: {'OK' if flask_secret else 'FALTANDO'}")
    print(f"JWT_SECRET_KEY: {'OK' if jwt_secret else 'FALTANDO'}")
    
    # Verificar variáveis do Supabase
    supabase_url = os.getenv('SUPABASE_URL')
    supabase_anon = os.getenv('SUPABASE_ANON_KEY')
    supabase_service = os.getenv('SUPABASE_SERVICE_ROLE_KEY')
    
    print(f"SUPABASE_URL: {'OK' if supabase_url else 'FALTANDO'}")
    print(f"SUPABASE_ANON_KEY: {'OK' if supabase_anon else 'FALTANDO'}")
    print(f"SUPABASE_SERVICE_ROLE_KEY: {'OK' if supabase_service else 'FALTANDO'}")
    
    print("=" * 40)
    
    # Verificar se todas estão configuradas
    all_configured = all([
        flask_env, flask_secret, jwt_secret,
        supabase_url, supabase_anon, supabase_service
    ])
    
    if all_configured:
        print("TODAS as variaveis estao configuradas!")
        return True
    else:
        print("ALGUMAS variaveis estao faltando!")
        print("Crie o arquivo .env na pasta backend/ com as configuracoes")
        return False

if __name__ == '__main__':
    test_environment()

