#!/usr/bin/env python3
"""
Script para inicializar o banco de dados
Cria o super admin e configura as tabelas necessárias
"""

import os
import sys
from dotenv import load_dotenv

# Carregar variáveis de ambiente
load_dotenv()

# Adicionar o diretório backend ao path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from db_client import get_supabase
from models import hash_password
from datetime import datetime, timezone, timedelta

def init_database():
    """Inicializa o banco de dados com dados básicos"""
    try:
        print("Inicializando banco de dados...")
        
        supabase = get_supabase()
        print("Conexao com Supabase estabelecida")
        
        # Verificar se super admin já existe
        response = supabase.table('super_admin_users').select('id').limit(1).execute()
        
        if response.data and len(response.data) > 0:
            print("Super Admin ja existe no banco de dados")
            return True
        
        # Criar Super Admin
        print("Criando Super Admin...")
        
        admin_data = {
            'email': 'admin@whitelabel.com',
            'password_hash': hash_password('Admin@123'),
            'role': 'super_admin',
            'full_name': 'Sistema Administrator',
            'is_active': True,
            'created_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
        }
        
        result = supabase.table('super_admin_users').insert(admin_data).execute()
        
        if result.data:
            print("Super Admin criado com sucesso!")
            print("Email: admin@whitelabel.com")
            print("Senha: Admin@123")
            print("IMPORTANTE: Altere a senha apos o primeiro login!")
            return True
        else:
            print("Falha ao criar Super Admin")
            return False
            
    except Exception as e:
        print(f"Erro ao inicializar banco de dados: {str(e)}")
        print("Verifique se:")
        print("1. As variaveis de ambiente estao configuradas")
        print("2. O Supabase esta acessivel")
        print("3. As tabelas foram criadas no Supabase")
        return False

def test_connection():
    """Testa a conexão com o banco"""
    try:
        print("Testando conexao com o banco...")
        supabase = get_supabase()
        
        # Teste simples
        response = supabase.table('super_admin_users').select('count').execute()
        print("Conexao com banco de dados OK")
        return True
        
    except Exception as e:
        print(f"Erro de conexao: {str(e)}")
        return False

if __name__ == '__main__':
    print("Inicializador do Banco de Dados - Indicador Pro")
    print("=" * 50)
    
    # Testar conexão primeiro
    if not test_connection():
        print("Nao foi possivel conectar ao banco de dados")
        print("Verifique as configuracoes do Supabase")
        sys.exit(1)
    
    # Inicializar banco
    if init_database():
        print("Banco de dados inicializado com sucesso!")
        print("Agora voce pode fazer login com:")
        print("Email: admin@whitelabel.com")
        print("Senha: Admin@123")
    else:
        print("Falha na inicializacao do banco de dados")
        sys.exit(1)
