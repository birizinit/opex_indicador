#!/usr/bin/env python3
"""
Script de inicialização para Railway
Configura o ambiente e inicia o servidor Flask
"""

import os
import sys
from app import create_app

def main():
    """Função principal para inicializar a aplicação no Railway"""
    
    # Configurar variáveis de ambiente padrão para produção
    os.environ.setdefault('FLASK_ENV', 'production')
    os.environ.setdefault('FLASK_SECRET_KEY', os.environ.get('FLASK_SECRET_KEY', 'railway-secret-key'))
    os.environ.setdefault('JWT_SECRET_KEY', os.environ.get('JWT_SECRET_KEY', 'railway-jwt-secret'))
    
    # Configurar CORS para produção
    os.environ.setdefault('CORS_ORIGINS', '*')
    
    # Criar aplicação
    app = create_app('production')
    
    # Obter porta do Railway (padrão: 5000)
    port = int(os.environ.get('PORT', 5000))
    
    # Iniciar servidor
    print(f"🚀 Iniciando servidor na porta {port}")
    print(f"🌍 Ambiente: {os.environ.get('FLASK_ENV', 'production')}")
    
    app.run(
        host='0.0.0.0',
        port=port,
        debug=False
    )

if __name__ == '__main__':
    main()
