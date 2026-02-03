from functools import wraps
from flask import request, jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity, get_jwt
from db_client import get_supabase
from datetime import datetime, timezone, timedelta

def log_activity(client_id, token_id, action_type, description=None, super_admin_id=None):
    """Helper function to log activities"""
    try:
        supabase = get_supabase()
        supabase.table('activity_logs').insert({
            'client_id': client_id,
            'token_id': token_id,
            'super_admin_id': super_admin_id,
            'action_type': action_type,
            'action_description': description,
            'ip_address': request.remote_addr,
            'user_agent': request.headers.get('User-Agent')
        }).execute()
    except Exception as e:
        print(f"Error logging activity: {str(e)}")

def super_admin_required():
    """Decorator to require super admin authentication"""
    def wrapper(fn):
        @wraps(fn)
        def decorator(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            if claims.get('role') != 'super_admin':
                return jsonify({'error': 'Super admin access required'}), 403
            return fn(*args, **kwargs)
        return decorator
    return wrapper

def client_admin_required():
    """Decorator to require white label client admin authentication"""
    def wrapper(fn):
        @wraps(fn)
        def decorator(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            if claims.get('role') != 'client_admin':
                return jsonify({'error': 'Client admin access required'}), 403
            return fn(*args, **kwargs)
        return decorator
    return wrapper

def token_required():
    """Decorator to require valid user token authentication"""
    def wrapper(fn):
        @wraps(fn)
        def decorator(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            if claims.get('role') != 'token_user':
                return jsonify({'error': 'Valid token required'}), 403
            return fn(*args, **kwargs)
        return decorator
    return wrapper

def get_current_user():
    """Get current authenticated user based on JWT claims"""
    try:
        verify_jwt_in_request()
        identity = get_jwt_identity()
        claims = get_jwt()
        role = claims.get('role')
        
        supabase = get_supabase()
        
        if role == 'super_admin':
            response = supabase.table('super_admin_users').select('*').eq('id', identity).execute()
            return response.data[0] if response.data else None
        elif role in ['client', 'client_admin']:
            # Compatibilidade:
            # - login legado: identity == client_id
            # - multi-admin: identity == client_admin_users.id e client_id vem em claims
            client_id = claims.get('client_id') or identity
            response = supabase.table('white_label_clients').select('*').eq('id', client_id).execute()
            return response.data[0] if response.data else None
        elif role == 'token_user':
            response = supabase.table('access_tokens').select('*').eq('id', identity).execute()
            return response.data[0] if response.data else None
        
        return None
    except:
        return None

def validate_token_access(token_string):
    """Validate if a token is active and update usage"""
    supabase = get_supabase()
    
    response = supabase.table('access_tokens').select('*, white_label_clients(*)').eq('token_value', token_string).execute()
    
    if not response.data:
        return None, "Invalid token"
    
    token = response.data[0]
    
    if not token['is_active']:
        return None, "Token is inactive"
    
    if token.get('expires_at'):
        from dateutil import parser
        expires_at = parser.parse(token['expires_at'])
        if expires_at < datetime.now(timezone(timedelta(hours=-3))):
            return None, "Token has expired"
    
    client = token.get('white_label_clients')
    if not client or client.get('status') != 'active':
        return None, "Client account is inactive"
    
    supabase.table('access_tokens').update({
        'last_used_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
    }).eq('id', token['id']).execute()
    
    return token, None
