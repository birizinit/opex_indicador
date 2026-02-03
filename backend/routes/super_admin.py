from flask import Blueprint, request, jsonify, send_from_directory
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from db_client import get_supabase
from utils.auth_helpers import log_activity
from models import set_password_hash, check_password
from datetime import datetime, timezone, timedelta
from functools import wraps
from werkzeug.utils import secure_filename
import os
import json

super_admin_bp = Blueprint('super_admin', __name__)

DEFAULT_LOGO_URL = os.environ.get('DEFAULT_LOGO_URL') or 'https://lovely-heliotrope-90c026.netlify.app/logo-vision.png'

def super_admin_required(fn):
    """Decorator to require super admin role"""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        claims = get_jwt()
        if claims.get('role') != 'super_admin':
            return jsonify({'error': 'Super admin access required'}), 403
        return fn(*args, **kwargs)
    return wrapper

# ============= DASHBOARD STATISTICS =============

@super_admin_bp.route('/dashboard/stats', methods=['GET'])
@super_admin_required
def get_dashboard_stats():
    """Get overall system statistics for dashboard"""
    try:
        supabase = get_supabase()
        
        clients_response = supabase.table('white_label_clients').select('id, status, created_at', count='exact').execute()
        total_clients = clients_response.count if hasattr(clients_response, 'count') else len(clients_response.data)
        
        active_clients_response = supabase.table('white_label_clients').select('id', count='exact').eq('status', 'active').execute()
        active_clients = active_clients_response.count if hasattr(active_clients_response, 'count') else len(active_clients_response.data)
        
        tokens_response = supabase.table('access_tokens').select('id', count='exact').execute()
        total_tokens = tokens_response.count if hasattr(tokens_response, 'count') else len(tokens_response.data)
        
        active_tokens_response = supabase.table('access_tokens').select('id', count='exact').eq('is_active', True).execute()
        active_tokens = active_tokens_response.count if hasattr(active_tokens_response, 'count') else len(active_tokens_response.data)
        
        signals_response = supabase.table('signal_history').select('id', count='exact').execute()
        total_signals = signals_response.count if hasattr(signals_response, 'count') else len(signals_response.data)
        
        return jsonify({
            'total_clients': total_clients,
            'active_clients': active_clients,
            'total_tokens': total_tokens,
            'total_signals': total_signals
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch stats: {str(e)}'}), 500

# ============= CLIENT MANAGEMENT =============

@super_admin_bp.route('/clients', methods=['GET'])
@super_admin_required
def get_all_clients():
    """Get all white label clients with statistics"""
    try:
        supabase = get_supabase()
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)
        search = request.args.get('search', '')
        status_filter = request.args.get('status', 'all')
        
        query = supabase.table('white_label_clients').select('*')
        
        if status_filter == 'active':
            query = query.eq('status', 'active')
        elif status_filter == 'inactive':
            query = query.neq('status', 'active')
        
        if search:
            query = query.or_(f'company_name.ilike.%{search}%,email.ilike.%{search}%')
        
        response = query.order('created_at', desc=True).execute()
        
        clients_data = []
        for client in response.data:
            tokens_response = supabase.table('access_tokens').select('id', count='exact').eq('client_id', client['id']).execute()
            total_tokens = tokens_response.count if hasattr(tokens_response, 'count') else len(tokens_response.data)
            
            active_tokens_response = supabase.table('access_tokens').select('id', count='exact').eq('client_id', client['id']).eq('is_active', True).execute()
            active_tokens = active_tokens_response.count if hasattr(active_tokens_response, 'count') else len(active_tokens_response.data)
            
            client['total_tokens'] = total_tokens
            client['active_tokens'] = active_tokens
            clients_data.append(client)
        
        start_idx = (page - 1) * per_page
        end_idx = start_idx + per_page
        paginated_clients = clients_data[start_idx:end_idx]
        
        return jsonify({
            'clients': paginated_clients,
            'total': len(clients_data),
            'pages': (len(clients_data) + per_page - 1) // per_page,
            'current_page': page,
            'per_page': per_page
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch clients: {str(e)}'}), 500

@super_admin_bp.route('/clients/<client_id>', methods=['GET'])
@super_admin_required
def get_client_details(client_id):
    """Get detailed information about a specific client"""
    try:
        supabase = get_supabase()
        
        client_response = supabase.table('white_label_clients').select('*').eq('id', client_id).execute()
        
        if not client_response.data:
            return jsonify({'error': 'Client not found'}), 404
        
        client = client_response.data[0]
        
        customization = supabase.table('client_customization').select('*').eq('client_id', client_id).execute()
        client['customization'] = customization.data[0] if customization.data else None
        
        tokens = supabase.table('access_tokens').select('*').eq('client_id', client_id).order('created_at', desc=True).execute()
        client['tokens'] = tokens.data if tokens.data else []
        
        recent_activity = supabase.table('activity_logs').select('*').eq('client_id', client_id).order('created_at', desc=True).limit(10).execute()
        client['recent_activity'] = recent_activity.data if recent_activity.data else []
        
        return jsonify(client), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch client details: {str(e)}'}), 500

@super_admin_bp.route('/clients', methods=['POST'])
@super_admin_required
def create_client():
    """Create a new white label client"""
    try:
        data = request.get_json()
        
        required_fields = ['email', 'password', 'company_name']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        supabase = get_supabase()
        
        existing = supabase.table('white_label_clients').select('id').eq('email', data['email']).execute()
        if existing.data:
            return jsonify({'error': 'Email already exists'}), 400
        
        new_client = {
            'email': data['email'],
            'password_hash': set_password_hash(data['password']),
            'company_name': data['company_name'],
            'iframe_url': data.get('iframe_url'),
            'status': data.get('status', 'trial'),
            'max_tokens': data.get('max_tokens', 100)
        }
        
        response = supabase.table('white_label_clients').insert(new_client).execute()
        
        if response.data:
            client_id = response.data[0]['id']
            
            supabase.table('client_customization').insert({
                'client_id': client_id,
                'company_name_display': data['company_name']
            }).execute()
            
            supabase.table('client_confluence_settings').insert({
                'client_id': client_id
            }).execute()
            
            default_assets = [
                {'client_id': client_id, 'asset_symbol': 'BTCUSDT', 'display_name': 'Bitcoin', 'sort_order': 1},
                {'client_id': client_id, 'asset_symbol': 'ETHUSDT', 'display_name': 'Ethereum', 'sort_order': 2},
                {'client_id': client_id, 'asset_symbol': 'BNBUSDT', 'display_name': 'Binance Coin', 'sort_order': 3}
            ]
            supabase.table('client_assets').insert(default_assets).execute()
            
            admin_id = get_jwt_identity()
            log_activity(client_id, None, 'client_created', f"Client {data['company_name']} created", super_admin_id=admin_id)
            
            return jsonify(response.data[0]), 201
        
        return jsonify({'error': 'Failed to create client'}), 500
    except Exception as e:
        return jsonify({'error': f'Failed to create client: {str(e)}'}), 500

# ============= CLIENT ADMIN USERS (MULTI-ADMIN) =============

@super_admin_bp.route('/clients/<client_id>/admins', methods=['GET'])
@super_admin_required
def list_client_admins(client_id):
    """List admin users for a given client_id (multi-admin support)"""
    try:
        supabase = get_supabase()

        # Instalações antigas podem não ter a tabela ainda
        try:
            resp = supabase.table('client_admin_users')\
                .select('id, client_id, email, role, full_name, is_active, last_login_at, created_at, updated_at')\
                .eq('client_id', client_id)\
                .order('created_at', desc=True)\
                .execute()
            return jsonify({'admins': resp.data if resp.data else [], 'total': len(resp.data) if resp.data else 0}), 200
        except Exception:
            return jsonify({'admins': [], 'total': 0, 'warning': 'client_admin_users table not found (run migrations)'}), 200

    except Exception as e:
        return jsonify({'error': f'Failed to list client admins: {str(e)}'}), 500


@super_admin_bp.route('/clients/<client_id>/admins', methods=['POST'])
@super_admin_required
def create_client_admin_user(client_id):
    """Create an additional admin user for an existing client_id"""
    try:
        data = request.get_json() or {}
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or ''

        if not email or not password:
            return jsonify({'error': 'Email and password required'}), 400

        supabase = get_supabase()

        # Garantir que o cliente existe
        client_resp = supabase.table('white_label_clients').select('id').eq('id', client_id).execute()
        if not client_resp.data:
            return jsonify({'error': 'Client not found'}), 404

        now_iso = datetime.now(timezone(timedelta(hours=-3))).isoformat()
        new_admin = {
            'client_id': client_id,
            'email': email,
            'password_hash': set_password_hash(password),
            'role': 'client',
            'full_name': data.get('full_name'),
            'is_active': True if data.get('is_active') is None else bool(data.get('is_active')),
            'created_at': now_iso,
            'updated_at': now_iso
        }

        try:
            resp = supabase.table('client_admin_users').insert(new_admin).execute()
        except Exception as e:
            # Mais comum: violação de UNIQUE(email)
            if 'duplicate' in str(e).lower() or 'unique' in str(e).lower():
                return jsonify({'error': 'Email already exists'}), 400
            return jsonify({'error': f'Failed to create client admin: {str(e)}'}), 500

        admin_id = get_jwt_identity()
        log_activity(client_id, None, 'client_admin_created', f"Additional client admin created: {email}", super_admin_id=admin_id)

        created = resp.data[0] if resp.data else {}
        created.pop('password_hash', None)
        return jsonify(created), 201

    except Exception as e:
        return jsonify({'error': f'Failed to create client admin: {str(e)}'}), 500

@super_admin_bp.route('/clients/<client_id>', methods=['PUT'])
@super_admin_required
def update_client(client_id):
    """Update client information"""
    try:
        supabase = get_supabase()
        data = request.get_json()
        
        updates = {}
        if 'company_name' in data:
            updates['company_name'] = data['company_name']
        if 'email' in data:
            updates['email'] = data['email']
        if 'iframe_url' in data:
            updates['iframe_url'] = data['iframe_url']
        if 'status' in data:
            updates['status'] = data['status']
        if 'max_tokens' in data:
            updates['max_tokens'] = data['max_tokens']
        if 'password' in data:
            updates['password_hash'] = set_password_hash(data['password'])
        
        if updates:
            updates['updated_at'] = datetime.now(timezone(timedelta(hours=-3))).isoformat()
            response = supabase.table('white_label_clients').update(updates).eq('id', client_id).execute()
            
            if response.data:
                admin_id = get_jwt_identity()
                log_activity(client_id, None, 'client_updated', 'Client information updated', super_admin_id=admin_id)
                return jsonify(response.data[0]), 200
        
        return jsonify({'error': 'No updates provided'}), 400
    except Exception as e:
        return jsonify({'error': f'Failed to update client: {str(e)}'}), 500

@super_admin_bp.route('/clients/<client_id>', methods=['DELETE'])
@super_admin_required
def delete_client(client_id):
    """Deactivate a client (soft delete)"""
    try:
        supabase = get_supabase()
        
        response = supabase.table('white_label_clients').update({
            'status': 'cancelled',
            'is_active': False,
            'updated_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
        }).eq('id', client_id).execute()
        
        if response.data:
            admin_id = get_jwt_identity()
            log_activity(client_id, None, 'client_deleted', 'Client deactivated', super_admin_id=admin_id)
            return jsonify({'message': 'Client deactivated successfully'}), 200
        
        return jsonify({'error': 'Client not found'}), 404
    except Exception as e:
        return jsonify({'error': f'Failed to delete client: {str(e)}'}), 500

@super_admin_bp.route('/clients/<client_id>/toggle', methods=['PUT'])
@super_admin_required
def toggle_client_status(client_id):
    """Toggle client active status"""
    try:
        supabase = get_supabase()
        
        client = supabase.table('white_label_clients').select('status').eq('id', client_id).execute()
        
        if not client.data:
            return jsonify({'error': 'Client not found'}), 404
        
        current_status = client.data[0]['status']
        new_status = 'active' if current_status != 'active' else 'suspended'
        
        response = supabase.table('white_label_clients').update({
            'status': new_status,
            'updated_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
        }).eq('id', client_id).execute()
        
        if response.data:
            admin_id = get_jwt_identity()
            log_activity(client_id, None, 'client_status_changed', f'Status changed to {new_status}', super_admin_id=admin_id)
            return jsonify(response.data[0]), 200
        
        return jsonify({'error': 'Failed to update status'}), 500
    except Exception as e:
        return jsonify({'error': f'Failed to toggle status: {str(e)}'}), 500

# ============= TOKENS MANAGEMENT =============

@super_admin_bp.route('/tokens', methods=['GET'])
@super_admin_required
def get_all_tokens():
    """Get all tokens across all clients"""
    try:
        supabase = get_supabase()
        
        response = supabase.table('access_tokens').select('*, white_label_clients(company_name)').order('created_at', desc=True).execute()
        
        return jsonify({
            'tokens': response.data if response.data else [],
            'total': len(response.data) if response.data else 0
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch tokens: {str(e)}'}), 500

# ============= ANALYTICS =============

@super_admin_bp.route('/analytics/recent-activity', methods=['GET'])
@super_admin_required
def get_recent_activity():
    """Get recent system-wide activity"""
    try:
        supabase = get_supabase()
        limit = request.args.get('limit', 50, type=int)
        
        response = supabase.table('activity_logs').select('*, white_label_clients(company_name)').order('created_at', desc=True).limit(limit).execute()
        
        return jsonify({
            'activities': response.data if response.data else []
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch activity: {str(e)}'}), 500

@super_admin_bp.route('/profile', methods=['GET'])
@super_admin_required
def get_super_admin_profile():
    """Get super admin profile"""
    try:
        admin_id = get_jwt_identity()
        supabase = get_supabase()
        
        response = supabase.table('super_admin_users').select('*').eq('id', admin_id).execute()
        
        if not response.data:
            return jsonify({'error': 'Admin not found'}), 404
        
        admin = response.data[0]
        admin.pop('password_hash', None)
        
        return jsonify(admin), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch profile: {str(e)}'}), 500

@super_admin_bp.route('/profile', methods=['PUT'])
@super_admin_required
def update_super_admin_profile():
    """Update super admin profile"""
    try:
        admin_id = get_jwt_identity()
        supabase = get_supabase()
        data = request.get_json()
        
        updates = {}
        if 'email' in data:
            updates['email'] = data['email']
        if 'full_name' in data:
            updates['full_name'] = data['full_name']
        if 'password' in data:
            updates['password_hash'] = set_password_hash(data['password'])
        
        if updates:
            updates['updated_at'] = datetime.now(timezone(timedelta(hours=-3))).isoformat()
            response = supabase.table('super_admin_users').update(updates).eq('id', admin_id).execute()
            
            if response.data:
                admin = response.data[0]
                admin.pop('password_hash', None)
                return jsonify(admin), 200
        
        return jsonify({'error': 'No updates provided'}), 400
    except Exception as e:
        return jsonify({'error': f'Failed to update profile: {str(e)}'}), 500

# ============= CLIENT CUSTOMIZATION MANAGEMENT =============

@super_admin_bp.route('/clients/<client_id>/customization', methods=['GET'])
@super_admin_required
def get_client_customization(client_id):
    """Get client customization settings"""
    try:
        supabase = get_supabase()
        response = supabase.table('client_customization').select('*').eq('client_id', client_id).execute()
        
        if not response.data:
            # Create default customization if not exists
            default_customization = {
                'client_id': client_id,
                'logo_url': DEFAULT_LOGO_URL,
                'hide_bankroll_management': False,
                'analysis_labels': {}
            }
            created = supabase.table('client_customization').insert(default_customization).execute()
            return jsonify(created.data[0] if created.data else {}), 200

        result = response.data[0]

        # Garantir que logo_url exista e persistir automaticamente quando estiver vazio/nulo
        if not result.get('logo_url'):
            result['logo_url'] = DEFAULT_LOGO_URL
            supabase.table('client_customization').update({
                'logo_url': DEFAULT_LOGO_URL,
                'updated_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
            }).eq('client_id', client_id).execute()

        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch customization: {str(e)}'}), 500

@super_admin_bp.route('/clients/<client_id>/customization', methods=['PUT'])
@super_admin_required
def update_client_customization(client_id):
    """Update client customization settings (Super Admin)"""
    try:
        supabase = get_supabase()
        data = request.get_json()
        
        updates = {'updated_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()}
        
        allowed_fields = [
            'logo_url', 'logo_file', 'favicon_url', 'company_name_display',
            'primary_color', 'secondary_color', 'success_color', 'danger_color',
            'background_color', 'text_color', 'sidebar_color', 'accent_color', 
            'custom_css', 'custom_domain', 'logo_path', 'hide_bankroll_management', 
            'analysis_labels', 'custom_title', 'custom_subtitle', 'button_texts', 
            'custom_links', 'ui_visibility', 'button_style'
        ]
        
        # JSONB fields that need special handling
        jsonb_fields = ['analysis_labels', 'button_texts', 'custom_links', 'ui_visibility', 'button_style']
        
        for field in allowed_fields:
            if field in data:
                # For JSONB fields, ensure we're passing dict/list, not string
                if field in jsonb_fields:
                    # Supabase Python SDK handles JSON automatically, just pass the dict
                    updates[field] = data[field]
                else:
                    updates[field] = data[field]
        
        # Legacy support: Ensure analysis_labels is properly formatted as JSON
        if 'analysis_labels' in updates and isinstance(updates['analysis_labels'], str):
            try:
                updates['analysis_labels'] = json.loads(updates['analysis_labels'])
            except:
                pass
        
        response = supabase.table('client_customization').update(updates).eq('client_id', client_id).execute()
        
        admin_id = get_jwt_identity()
        log_activity(client_id, None, 'customization_updated', 'Client customization updated by super admin', super_admin_id=admin_id)
        
        return jsonify(response.data[0] if response.data else {}), 200
    except Exception as e:
        return jsonify({'error': f'Failed to update customization: {str(e)}'}), 500

@super_admin_bp.route('/clients/<client_id>/customization/logo', methods=['POST'])
@super_admin_required
def upload_client_logo(client_id):
    """Upload custom logo for client (Super Admin)"""
    try:
        if 'logo' not in request.files:
            return jsonify({'error': 'No logo file provided'}), 400
        
        file = request.files['logo']
        
        if file.filename == '':
            return jsonify({'error': 'No selected file'}), 400
        
        # Validate file extension
        allowed_extensions = {'png', 'jpg', 'jpeg', 'svg', 'webp'}
        file_ext = file.filename.rsplit('.', 1)[1].lower() if '.' in file.filename else ''
        
        if file_ext not in allowed_extensions:
            return jsonify({'error': f'Invalid file type. Allowed: {", ".join(allowed_extensions)}'}), 400
        
        # Create upload directory if it doesn't exist
        upload_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads', 'logos')
        os.makedirs(upload_dir, exist_ok=True)
        
        # Generate secure filename with client_id prefix
        filename = secure_filename(f"{client_id}_{int(datetime.now().timestamp())}.{file_ext}")
        filepath = os.path.join(upload_dir, filename)
        
        # Save file
        file.save(filepath)
        
        # Update database with logo path
        supabase = get_supabase()
        logo_url = f"/api/client/customization/logo/{filename}"
        
        updates = {
            'logo_path': filepath,
            'logo_url': logo_url,
            'updated_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
        }
        
        response = supabase.table('client_customization').update(updates).eq('client_id', client_id).execute()
        
        admin_id = get_jwt_identity()
        log_activity(client_id, None, 'logo_uploaded', 'Custom logo uploaded by super admin', super_admin_id=admin_id)
        
        return jsonify({
            'message': 'Logo uploaded successfully',
            'logo_url': logo_url,
            'filename': filename
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to upload logo: {str(e)}'}), 500
