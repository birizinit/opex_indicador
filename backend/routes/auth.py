from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, create_refresh_token, jwt_required, get_jwt_identity, get_jwt
from db_client import get_supabase
from utils.auth_helpers import log_activity, validate_token_access
from models import check_password, hash_password
from datetime import datetime, timezone, timedelta

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/setup/init-super-admin', methods=['POST'])
def init_super_admin():
    """Initialize Super Admin user (for first-time setup)"""
    data = request.get_json()
    
    # Require a setup key for security
    setup_key = data.get('setup_key') if data else None
    if setup_key != 'INIT_WHITELABEL_2025':
        return jsonify({'error': 'Invalid setup key'}), 403
    
    supabase = get_supabase()
    
    try:
        # Check if super admin already exists
        response = supabase.table('super_admin_users').select('id').limit(1).execute()
        if response.data and len(response.data) > 0:
            return jsonify({'message': 'Super Admin already exists', 'exists': True}), 200
        
        # Create Super Admin
        email = 'admin@whitelabel.com'
        password = 'Admin@123'
        password_hash = hash_password(password)
        
        admin_data = {
            'email': email,
            'password_hash': password_hash,
            'role': 'super_admin',
            'full_name': 'Sistema Administrator',
            'is_active': True
        }
        
        result = supabase.table('super_admin_users').insert(admin_data).execute()
        
        if result.data:
            return jsonify({
                'message': 'Super Admin created successfully!',
                'email': email,
                'password': password,
                'note': 'Please change this password after first login'
            }), 201
        else:
            return jsonify({'error': 'Failed to create Super Admin'}), 500
            
    except Exception as e:
        return jsonify({'error': f'Setup failed: {str(e)}'}), 500

@auth_bp.route('/setup/reset-super-admin-password', methods=['POST'])
def reset_super_admin_password():
    """Reset Super Admin password (for troubleshooting)"""
    data = request.get_json()
    
    # Require setup key
    setup_key = data.get('setup_key') if data else None
    if setup_key != 'INIT_WHITELABEL_2025':
        return jsonify({'error': 'Invalid setup key'}), 403
    
    supabase = get_supabase()
    
    try:
        # Get Super Admin
        response = supabase.table('super_admin_users').select('*').eq('email', 'admin@whitelabel.com').execute()
        
        if not response.data:
            return jsonify({'error': 'Super Admin not found. Use /setup/init-super-admin first'}), 404
        
        # Reset password
        password = 'Admin@123'
        password_hash = hash_password(password)
        
        result = supabase.table('super_admin_users').update({
            'password_hash': password_hash
        }).eq('email', 'admin@whitelabel.com').execute()
        
        if result.data:
            return jsonify({
                'message': 'Password reset successfully!',
                'email': 'admin@whitelabel.com',
                'password': password
            }), 200
        else:
            return jsonify({'error': 'Failed to reset password'}), 500
            
    except Exception as e:
        return jsonify({'error': f'Reset failed: {str(e)}'}), 500

@auth_bp.route('/super-admin-login', methods=['POST'])
def super_admin_login():
    """Super Admin login endpoint"""
    data = request.get_json()
    
    if not data or not data.get('email') or not data.get('password'):
        return jsonify({'error': 'Email and password required'}), 400
    
    supabase = get_supabase()
    
    try:
        response = supabase.table('super_admin_users').select('*').eq('email', data['email']).execute()
        
        if not response.data:
            return jsonify({'error': 'Invalid credentials'}), 401
        
        admin = response.data[0]
        
        if not check_password(data['password'], admin['password_hash']):
            return jsonify({'error': 'Invalid credentials'}), 401
        
        if not admin.get('is_active', True):
            return jsonify({'error': 'Account is inactive'}), 403
        
        supabase.table('super_admin_users').update({
            'last_login_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
        }).eq('id', admin['id']).execute()
        
        additional_claims = {'role': 'super_admin', 'email': admin['email']}
        access_token = create_access_token(identity=admin['id'], additional_claims=additional_claims)
        refresh_token = create_refresh_token(identity=admin['id'], additional_claims=additional_claims)
        
        log_activity(None, None, 'super_admin_login', f"Super Admin {admin['email']} logged in", super_admin_id=admin['id'])
        
        return jsonify({
            'access_token': access_token,
            'refresh_token': refresh_token,
            'user': {
                'id': admin['id'],
                'email': admin['email'],
                'role': admin['role'],
                'full_name': admin.get('full_name'),
                'created_at': admin['created_at'],
                'last_login_at': admin.get('last_login_at'),
                'is_active': admin.get('is_active', True)
            },
            'role': 'super_admin'
        }), 200
    except Exception as e:
        return jsonify({'error': f'Login failed: {str(e)}'}), 500

@auth_bp.route('/client/login', methods=['POST'])
def client_login():
    """White Label Client login endpoint"""
    data = request.get_json()
    
    if not data or not data.get('email') or not data.get('password'):
        return jsonify({'error': 'Email and password required'}), 400
    
    supabase = get_supabase()
    
    try:
        email_raw = data['email'].strip()
        # Compatibilidade: versões antigas podem ter email salvo com maiúsculas.
        # Tentamos primeiro exatamente como veio, depois em lower-case.
        email_candidates = [email_raw]
        email_lower = email_raw.lower()
        if email_lower != email_raw:
            email_candidates.append(email_lower)

        # 1) ✅ NOVO: tentar autenticar via tabela de admins do cliente (múltiplos por client_id)
        admin_user = None
        try:
            for candidate in email_candidates:
                admin_resp = supabase.table('client_admin_users').select('*').eq('email', candidate).execute()
                if admin_resp.data:
                    admin_user = admin_resp.data[0]
                    break
        except Exception as _e:
            # Tabela pode não existir em instalações antigas; segue fluxo legado
            admin_user = None

        if admin_user:
            if not check_password(data['password'], admin_user['password_hash']):
                return jsonify({'error': 'Invalid credentials'}), 401

            if not admin_user.get('is_active', True):
                return jsonify({'error': 'Account is inactive'}), 403

            client_id = admin_user.get('client_id')
            if not client_id:
                return jsonify({'error': 'Client not found for this admin user'}), 404

            client_resp = supabase.table('white_label_clients').select('*').eq('id', client_id).execute()
            if not client_resp.data:
                return jsonify({'error': 'Client not found'}), 404

            client = client_resp.data[0]

            client_status = str(client.get('status', '')).strip().lower()
            if client_status != 'active':
                return jsonify({'error': f'Account status is: {client.get("status")}' }), 403

            # Atualizar last_login do admin e do cliente
            now_iso = datetime.now(timezone(timedelta(hours=-3))).isoformat()
            try:
                supabase.table('client_admin_users').update({'last_login_at': now_iso}).eq('id', admin_user['id']).execute()
            except Exception:
                pass
            supabase.table('white_label_clients').update({'last_login_at': now_iso}).eq('id', client['id']).execute()

            log_activity(client['id'], None, 'client_login', f"Client admin {admin_user.get('email')} logged in")

            customization = supabase.table('client_customization').select('*').eq('client_id', client['id']).execute()
            theme = customization.data[0] if customization.data else {}

            tokens_response = supabase.table('access_tokens').select('id', count='exact').eq('client_id', client['id']).eq('is_active', True).execute()
            active_tokens_count = tokens_response.count if hasattr(tokens_response, 'count') else 0

            additional_claims = {
                'role': 'client',
                'client_id': client['id'],
                'client_admin_id': admin_user['id'],
                'email': admin_user.get('email')
            }
            access_token = create_access_token(identity=admin_user['id'], additional_claims=additional_claims)
            refresh_token = create_refresh_token(identity=admin_user['id'], additional_claims=additional_claims)

            # ⚠️ Compatibilidade: 'user' continua representando o CLIENTE (como antes)
            return jsonify({
                'access_token': access_token,
                'refresh_token': refresh_token,
                'client_id': client['id'],
                'admin_user_id': admin_user['id'],
                'user': {
                    'id': client['id'],
                    'email': client['email'],
                    'company_name': client['company_name'],
                    'iframe_url': client.get('iframe_url', 'https://www.tradingview.com'),
                    'status': client['status'],
                    'max_tokens': client.get('max_tokens', 100),
                    'current_token_count': client.get('current_token_count', 0),
                    'active_tokens_count': active_tokens_count,
                    'created_at': client['created_at'],
                    'last_login_at': client.get('last_login_at')
                },
                'theme': theme,
                'role': 'client'
            }), 200

        # 2) ✅ LEGADO: autenticar direto pela tabela de clientes (1 cliente = 1 login)
        response = None
        for candidate in email_candidates:
            response = supabase.table('white_label_clients').select('*').eq('email', candidate).execute()
            if response.data:
                break

        if not response.data:
            return jsonify({'error': 'Invalid credentials'}), 401

        client = response.data[0]

        # Debug: print client data to see what we're getting
        print(f"[DEBUG] Client data from client login: {client}")
        print(f"[DEBUG] iframe_url: {client.get('iframe_url')}")

        if not check_password(data['password'], client['password_hash']):
            return jsonify({'error': 'Invalid credentials'}), 401

        # Normalize status for comparison (handle case sensitivity and whitespace)
        client_status = str(client.get('status', '')).strip().lower()
        if client_status != 'active':
            return jsonify({'error': f'Account status is: {client["status"]}'}), 403

        supabase.table('white_label_clients').update({
            'last_login_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
        }).eq('id', client['id']).execute()

        log_activity(client['id'], None, 'client_login', f"Client {client['company_name']} logged in")

        customization = supabase.table('client_customization').select('*').eq('client_id', client['id']).execute()
        theme = customization.data[0] if customization.data else {}

        tokens_response = supabase.table('access_tokens').select('id', count='exact').eq('client_id', client['id']).eq('is_active', True).execute()
        active_tokens_count = tokens_response.count if hasattr(tokens_response, 'count') else 0

        additional_claims = {'role': 'client', 'client_id': client['id'], 'email': client['email']}
        access_token = create_access_token(identity=client['id'], additional_claims=additional_claims)
        refresh_token = create_refresh_token(identity=client['id'], additional_claims=additional_claims)

        return jsonify({
            'access_token': access_token,
            'refresh_token': refresh_token,
            'client_id': client['id'],
            'user': {
                'id': client['id'],
                'email': client['email'],
                'company_name': client['company_name'],
                'iframe_url': client.get('iframe_url', 'https://www.tradingview.com'),  # Use real iframe_url from database
                'status': client['status'],
                'max_tokens': client.get('max_tokens', 100),
                'current_token_count': client.get('current_token_count', 0),
                'active_tokens_count': active_tokens_count,
                'created_at': client['created_at'],
                'last_login_at': client.get('last_login_at')
            },
            'theme': theme,
            'role': 'client'
        }), 200
    except Exception as e:
        return jsonify({'error': f'Login failed: {str(e)}'}), 500

@auth_bp.route('/token/validate', methods=['POST'])
def token_validate():
    """End User Token-based login endpoint"""
    data = request.get_json()
    
    if not data or not data.get('token'):
        return jsonify({'error': 'Token required'}), 400
    
    token_value = data['token'].strip()
    
    try:
        supabase = get_supabase()
        
        # Robust fallback: try token_value first, then token
        response = None
        try:
            response = supabase.table('access_tokens').select('*, white_label_clients(*)').eq('token_value', token_value).execute()
        except:
            pass
            
        if not response or not response.data:
            # Fallback to old 'token' column
            try:
                response = supabase.table('access_tokens').select('*, white_label_clients(*)').eq('token', token_value).execute()
            except:
                pass
        
        if not response or not response.data:
            return jsonify({'error': 'Invalid token'}), 401
        
        token = response.data[0]
        
        if not token['is_active']:
            return jsonify({'error': 'Token is inactive'}), 401
        
        if token.get('expires_at'):
            from dateutil import parser
            expires_at = parser.parse(token['expires_at'])
            if expires_at < datetime.now(timezone(timedelta(hours=-3))):
                return jsonify({'error': 'Token has expired'}), 401
        
        client_data = token.get('white_label_clients')
        if not client_data or client_data.get('status') != 'active':
            return jsonify({'error': 'Client account is not active'}), 403
        
        # Debug: print client_data to see what we're getting
        print(f"[DEBUG] Client data from token login: {client_data}")
        print(f"[DEBUG] iframe_url: {client_data.get('iframe_url')}")
        
        supabase.table('access_tokens').update({
            'last_used_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
        }).eq('id', token['id']).execute()
        
        session_data = {
            'token_id': token['id'],
            'ip_address': request.remote_addr,
            'user_agent': request.headers.get('User-Agent', ''),
            'is_active': True
        }
        supabase.table('end_user_sessions').insert(session_data).execute()
        
        log_activity(token['client_id'], token['id'], 'token_login', f"Token {token['token_name']} accessed system")
        
        customization = supabase.table('client_customization').select('*').eq('client_id', token['client_id']).execute()
        theme = customization.data[0] if customization.data else {}
        
        assets = supabase.table('client_assets').select('*').eq('client_id', token['client_id']).eq('is_active', True).execute()
        assets_list = assets.data if assets.data else []
        
        confluence = supabase.table('client_confluence_settings').select('*').eq('client_id', token['client_id']).execute()
        confluence_settings = confluence.data[0] if confluence.data else {}
        
        additional_claims = {
            'role': 'token_user',
            'client_id': token['client_id'],
            'token_id': token['id']
        }
        access_token = create_access_token(identity=token['id'], additional_claims=additional_claims)
        refresh_token = create_refresh_token(identity=token['id'], additional_claims=additional_claims)
        
        return jsonify({
            'access_token': access_token,
            'refresh_token': refresh_token,
            'token': {
                'id': token['id'],
                'token_name': token['token_name'],
                'client_id': token['client_id']
            },
            'client': {
                'id': client_data['id'],
                'company_name': client_data['company_name'],
                'iframe_url': client_data.get('iframe_url', 'https://www.tradingview.com')  # Use real iframe_url from database
            },
            'theme': theme,
            'assets': assets_list,
            'confluence_settings': confluence_settings,
            'role': 'token_user'
        }), 200
    except Exception as e:
        return jsonify({'error': f'Token validation failed: {str(e)}'}), 500

@auth_bp.route('/verify', methods=['GET'])
@jwt_required()
def verify_token():
    """Verify JWT token and return user info"""
    identity = get_jwt_identity()
    claims = get_jwt()
    role = claims.get('role')
    
    return jsonify({
        'valid': True,
        'role': role,
        'identity': identity,
        'claims': claims
    }), 200

@auth_bp.route('/logout', methods=['POST'])
@jwt_required()
def logout():
    """Logout endpoint"""
    claims = get_jwt()
    role = claims.get('role')
    client_id = claims.get('client_id')
    
    if client_id:
        log_activity(client_id, None, 'logout', f'{role} logged out')
    
    return jsonify({'message': 'Logged out successfully'}), 200

@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    """Refresh access token"""
    identity = get_jwt_identity()
    claims = get_jwt()
    
    additional_claims = {
        'role': claims.get('role'),
        'client_id': claims.get('client_id'),
        'token_id': claims.get('token_id'),
        'email': claims.get('email')
    }
    
    access_token = create_access_token(identity=identity, additional_claims=additional_claims)
    
    return jsonify({'access_token': access_token}), 200

@auth_bp.route('/test-db', methods=['GET'])
def test_database():
    """Test database connection"""
    try:
        supabase = get_supabase()
        
        # Test basic connection
        response = supabase.table('super_admin_users').select('count').execute()
        
        return jsonify({
            'status': 'success',
            'message': 'Database connection successful',
            'supabase_configured': True
        }), 200
        
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': f'Database connection failed: {str(e)}',
            'supabase_configured': False,
            'error_details': str(e)
        }), 500
