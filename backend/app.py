from flask import Flask, send_from_directory, redirect
from flask_cors import CORS
from flask_jwt_extended import JWTManager
import os
import sys
from dotenv import load_dotenv

# Carregar variáveis de ambiente do arquivo .env
load_dotenv()

# Adicionar o diretório backend ao path para imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config import config

def create_app(config_name='development'):
    """Application factory pattern"""
    app = Flask(__name__, 
                static_folder='../',
                static_url_path='')
    
    # Load configuration
    app.config.from_object(config[config_name])
    
    # Initialize extensions
    CORS(app, origins=app.config['CORS_ORIGINS'])
    jwt = JWTManager(app)
    
    # Create logs directory
    os.makedirs('logs', exist_ok=True)
    
    from routes.auth import auth_bp
    from routes.client import client_bp
    from routes.super_admin import super_admin_bp
    from routes.signals import signals_bp
    
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(client_bp, url_prefix='/api/client')
    app.register_blueprint(super_admin_bp, url_prefix='/api/super-admin')
    app.register_blueprint(signals_bp, url_prefix='/api/signals')
    
    @app.route('/')
    def index():
        """Redirect to user login page (default)"""
        return redirect('/user/login')
    
    @app.route('/app')
    def app_redirect():
        """Redireciona para a página de login do usuário"""
        return redirect('/user/login')
    
    # Rotas para páginas de login separadas
    @app.route('/user/login')
    def user_login_page():
        """Serve a página de login para usuários finais"""
        return send_from_directory('../user', 'login.html')
    
    @app.route('/admin/login')
    def admin_login_page():
        """Serve a página de login para clientes/experts"""
        return send_from_directory('../admin', 'login.html')
    
    @app.route('/super-admin/login')
    def super_admin_login_page():
        """Serve a página de login para super admins"""
        return send_from_directory('../super-admin', 'login.html')
    
    # Rotas para arquivos estáticos das páginas de login
    @app.route('/user/<path:filename>')
    def user_static(filename):
        """Serve arquivos estáticos da página de usuário"""
        return send_from_directory('../user', filename)
    
    @app.route('/admin/<path:filename>')
    def admin_static(filename):
        """Serve arquivos estáticos da página de admin"""
        return send_from_directory('../admin', filename)
    
    @app.route('/super-admin/<path:filename>')
    def super_admin_static(filename):
        """Serve arquivos estáticos da página de super admin"""
        return send_from_directory('../super-admin', filename)
    
    @app.route('/shared/<path:filename>')
    def shared_static(filename):
        """Serve arquivos estáticos compartilhados"""
        return send_from_directory('../shared', filename)
    
    # Manter compatibilidade com login.html antigo (redirecionar)
    @app.route('/login.html')
    def login_page():
        """Redireciona para a página de login do usuário"""
        return redirect('/user/login')
    
    @app.route('/index.html')
    def main_page():
        """Serve a página principal do app"""
        return send_from_directory('..', 'index.html')
    
    @app.route('/admin.html')
    def admin_page():
        """Serve a página de administração"""
        return send_from_directory('..', 'admin.html')
    
    @app.route('/super_admin_panel/<path:filename>')
    def super_admin_panel(filename):
        """Serve arquivos do painel Super Admin"""
        return send_from_directory('../super_admin_panel', filename)
    
    @app.route('/health')
    def health_check():
        return {'status': 'healthy', 'message': 'White Label Trading System API'}, 200
    
    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        return {'error': 'Token has expired'}, 401
    
    @jwt.invalid_token_loader
    def invalid_token_callback(error):
        return {'error': 'Invalid token'}, 401
    
    @jwt.unauthorized_loader
    def missing_token_callback(error):
        return {'error': 'Authorization token required'}, 401
    
    return app

# Criar instância da aplicação para Gunicorn (produção)
app = create_app(os.getenv('FLASK_ENV', 'production'))

if __name__ == '__main__':
    env = os.getenv('FLASK_ENV', 'development')
    dev_app = create_app(env)
    debug_mode = env == 'development'
    
    # Obter porta do ambiente (Railway usa PORT)
    port = int(os.environ.get('PORT', 5000))
    
    dev_app.run(host='0.0.0.0', port=port, debug=debug_mode)
