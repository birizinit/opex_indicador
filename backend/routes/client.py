from flask import Blueprint, request, jsonify, send_from_directory
from flask_jwt_extended import jwt_required, get_jwt
from db_client import get_supabase
from utils.auth_helpers import log_activity
from models import set_password_hash
from datetime import datetime, timezone, timedelta
from functools import wraps
from werkzeug.utils import secure_filename
import secrets
import os
import json

client_bp = Blueprint('client', __name__)

DEFAULT_LOGO_URL = os.environ.get('DEFAULT_LOGO_URL') or 'https://lovely-heliotrope-90c026.netlify.app/logo-vision.png'

def client_admin_required(fn):
    """Decorator to require client role"""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        claims = get_jwt()
        if claims.get('role') != 'client':
            return jsonify({'error': 'Client access required'}), 403
        return fn(*args, **kwargs)
    return wrapper

# ============= PROFILE MANAGEMENT =============

@client_bp.route('/profile', methods=['GET'])
@client_admin_required
def get_profile():
    """Get client profile"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        response = supabase.table('white_label_clients').select('*').eq('id', client_id).execute()
        
        if not response.data:
            return jsonify({'error': 'Client not found'}), 404
        
        client = response.data[0]
        client.pop('password_hash', None)
        
        tokens_response = supabase.table('access_tokens').select('id', count='exact').eq('client_id', client_id).eq('is_active', True).execute()
        client['active_tokens_count'] = tokens_response.count if hasattr(tokens_response, 'count') else len(tokens_response.data)
        
        return jsonify(client), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch profile: {str(e)}'}), 500

@client_bp.route('/profile', methods=['PUT'])
@client_admin_required
def update_profile():
    """Update client profile"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        data = request.get_json()
        updates = {}
        
        if 'company_name' in data:
            updates['company_name'] = data['company_name']
        if 'email' in data:
            updates['email'] = data['email']
        if 'iframe_url' in data:
            updates['iframe_url'] = data['iframe_url']
        if 'password' in data:
            updates['password_hash'] = set_password_hash(data['password'])
        
        if updates:
            updates['updated_at'] = datetime.now(timezone(timedelta(hours=-3))).isoformat()
            response = supabase.table('white_label_clients').update(updates).eq('id', client_id).execute()
            log_activity(client_id, None, 'profile_updated', 'Profile information updated')
            
            if response.data:
                result = response.data[0]
                result.pop('password_hash', None)
                return jsonify(result), 200
        
        return jsonify({'error': 'No updates provided'}), 400
    except Exception as e:
        return jsonify({'error': f'Failed to update profile: {str(e)}'}), 500

# ============= CUSTOMIZATION & THEME =============

@client_bp.route('/customization/public/<client_id>', methods=['GET'])
def get_customization_public(client_id):
    """Get client customization settings (public - for login page)"""
    try:
        supabase = get_supabase()
        response = supabase.table('client_customization').select('*').eq('client_id', client_id).execute()
        
        if not response.data:
            return jsonify({'error': 'Customization not found'}), 404
        
        # Retornar apenas campos públicos (não sensíveis)
        customization = response.data[0]
        public_data = {
            'logo_url': customization.get('logo_url') or DEFAULT_LOGO_URL,
            'favicon_url': customization.get('favicon_url'),
            'custom_title': customization.get('custom_title'),
            'custom_subtitle': customization.get('custom_subtitle'),
            'company_name_display': customization.get('company_name_display'),
            'primary_color': customization.get('primary_color'),
            'secondary_color': customization.get('secondary_color'),
            'background_color': customization.get('background_color'),
            'text_color': customization.get('text_color')
        }
        
        return jsonify(public_data), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch customization: {str(e)}'}), 500

@client_bp.route('/customization/default', methods=['GET'])
def get_customization_default():
    """Get default client customization (public - fallback for login page)"""
    try:
        supabase = get_supabase()
        # Buscar o primeiro cliente ativo (útil se houver apenas um cliente no sistema)
        response = supabase.table('client_customization').select('*').limit(1).execute()
        
        if not response.data:
            return jsonify({'message': 'No customization available'}), 404
        
        # Retornar apenas campos públicos
        customization = response.data[0]
        public_data = {
            'logo_url': customization.get('logo_url') or DEFAULT_LOGO_URL,
            'favicon_url': customization.get('favicon_url'),
            'custom_title': customization.get('custom_title'),
            'custom_subtitle': customization.get('custom_subtitle'),
            'company_name_display': customization.get('company_name_display'),
            'primary_color': customization.get('primary_color'),
            'secondary_color': customization.get('secondary_color'),
            'background_color': customization.get('background_color'),
            'text_color': customization.get('text_color')
        }
        
        return jsonify(public_data), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch customization: {str(e)}'}), 500

@client_bp.route('/customization', methods=['GET'])
@client_admin_required
def get_customization():
    """Get client customization settings"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        print(f"📥 [BACKEND] Buscando customização para client_id: {client_id}")
        
        supabase = get_supabase()
        response = supabase.table('client_customization').select('*').eq('client_id', client_id).execute()
        
        if not response.data:
            print(f"⚠️ [BACKEND] Nenhuma customização encontrada, criando padrão...")
            # Criar com valores padrão incluindo ui_visibility
            default_customization = {
                'client_id': client_id,
                'logo_url': DEFAULT_LOGO_URL,
                'ui_visibility': {
                    'show_stats': True,
                    'show_markets': True,
                    'show_bankroll': True,
                    'show_glossary': True,
                    'show_faq': True
                },
                'analysis_labels': {},
                'button_texts': {},
                'custom_links': {}
            }
            created = supabase.table('client_customization').insert(default_customization).execute()
            result = created.data[0] if created.data else {}
            print(f"✅ [BACKEND] Customização padrão criada: {json.dumps(result, indent=2, default=str)}")
            return jsonify(result), 200
        
        result = response.data[0]
        print(f"✅ [BACKEND] Customização encontrada")
        
        # Garantir que logo_url sempre exista com um valor padrão (e persistir no banco)
        if not result.get('logo_url'):
            print("⚠️ [BACKEND] logo_url não encontrado, aplicando padrão...")
            result['logo_url'] = DEFAULT_LOGO_URL
            supabase.table('client_customization').update({
                'logo_url': DEFAULT_LOGO_URL,
                'updated_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
            }).eq('client_id', client_id).execute()

        # Garantir que ui_visibility sempre exista com valores padrão
        if 'ui_visibility' not in result or result['ui_visibility'] is None:
            print(f"⚠️ [BACKEND] ui_visibility não encontrado, inicializando com padrão...")
            result['ui_visibility'] = {
                'show_stats': True,
                'show_markets': True,
                'show_bankroll': True,
                'show_glossary': True,
                'show_faq': True
            }
            # Atualizar no banco
            supabase.table('client_customization').update({
                'ui_visibility': result['ui_visibility']
            }).eq('client_id', client_id).execute()
        else:
            print(f"✅ [BACKEND] ui_visibility encontrado: {json.dumps(result['ui_visibility'], indent=2)}")
        
        return jsonify(result), 200
    except Exception as e:
        print(f"❌ [BACKEND] Erro ao buscar customização: {str(e)}")
        import traceback
        print(traceback.format_exc())
        return jsonify({'error': f'Failed to fetch customization: {str(e)}'}), 500

@client_bp.route('/customization', methods=['PUT'])
@client_admin_required
def update_customization():
    """Update client customization settings"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        data = request.get_json()
        
        print(f"📥 [BACKEND] Recebendo dados de customização para client_id: {client_id}")
        print(f"📥 [BACKEND] Dados recebidos: {json.dumps(data, indent=2)}")
        
        updates = {'updated_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()}
        
        allowed_fields = [
            'logo_url', 'logo_file', 'favicon_url', 'company_name_display',
            'primary_color', 'secondary_color', 'success_color', 'danger_color',
            'background_color', 'text_color', 'sidebar_color', 'accent_color', 'custom_css',
            'custom_domain', 'logo_path', 'hide_bankroll_management', 'analysis_labels', 'custom_title',
            'custom_subtitle', 'button_texts', 'custom_links', 'ui_visibility', 'button_style'
        ]
        
        # JSONB fields that need special handling
        jsonb_fields = ['analysis_labels', 'button_texts', 'custom_links', 'ui_visibility', 'button_style']
        
        for field in allowed_fields:
            if field in data:
                # For JSONB fields, ensure we're passing dict/list, not string
                if field in jsonb_fields:
                    # Supabase Python SDK handles JSON automatically, just pass the dict
                    updates[field] = data[field]
                    print(f"✅ [BACKEND] Campo JSONB '{field}' detectado: {json.dumps(data[field], indent=2)}")
                else:
                    updates[field] = data[field]
        
        print(f"📤 [BACKEND] Updates a serem enviados ao Supabase: {json.dumps(updates, indent=2, default=str)}")
        
        response = supabase.table('client_customization').update(updates).eq('client_id', client_id).execute()
        
        print(f"✅ [BACKEND] Resposta do Supabase: {json.dumps(response.data[0] if response.data else {}, indent=2, default=str)}")
        
        if response.data and 'ui_visibility' in response.data[0]:
            print(f"✅ [BACKEND] ui_visibility salvo no banco: {json.dumps(response.data[0]['ui_visibility'], indent=2)}")
        
        log_activity(client_id, None, 'customization_updated', 'Customization settings updated')
        
        return jsonify(response.data[0] if response.data else {}), 200
    except Exception as e:
        print(f"❌ [BACKEND] Erro ao atualizar customização: {str(e)}")
        import traceback
        print(traceback.format_exc())
        return jsonify({'error': f'Failed to update customization: {str(e)}'}), 500

@client_bp.route('/customization/logo', methods=['POST'])
@client_admin_required
def upload_logo():
    """Upload custom logo for client"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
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
        
        log_activity(client_id, None, 'logo_uploaded', 'Custom logo uploaded')
        
        return jsonify({
            'message': 'Logo uploaded successfully',
            'logo_url': logo_url,
            'filename': filename
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to upload logo: {str(e)}'}), 500

@client_bp.route('/customization/logo/<filename>', methods=['GET'])
def serve_logo(filename):
    """Serve uploaded logo files"""
    try:
        upload_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads', 'logos')
        return send_from_directory(upload_dir, filename)
    except Exception as e:
        return jsonify({'error': f'Logo not found: {str(e)}'}), 404

@client_bp.route('/customization/favicon', methods=['POST'])
@client_admin_required
def upload_favicon():
    """Upload custom favicon for client"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        if 'favicon' not in request.files:
            return jsonify({'error': 'No favicon file provided'}), 400
        
        file = request.files['favicon']
        
        if file.filename == '':
            return jsonify({'error': 'No selected file'}), 400
        
        # Validate file extension
        allowed_extensions = {'png', 'ico', 'svg'}
        file_ext = file.filename.rsplit('.', 1)[1].lower() if '.' in file.filename else ''
        
        if file_ext not in allowed_extensions:
            return jsonify({'error': f'Invalid file type. Allowed: {", ".join(allowed_extensions)}'}), 400
        
        # Create upload directory if it doesn't exist
        upload_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads', 'favicons')
        os.makedirs(upload_dir, exist_ok=True)
        
        # Generate secure filename with client_id prefix
        filename = secure_filename(f"{client_id}_favicon_{int(datetime.now().timestamp())}.{file_ext}")
        filepath = os.path.join(upload_dir, filename)
        
        # Save file
        file.save(filepath)
        
        # Update database with favicon URL
        supabase = get_supabase()
        favicon_url = f"/api/client/customization/favicon/{filename}"
        
        updates = {
            'favicon_url': favicon_url,
            'updated_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()
        }
        
        response = supabase.table('client_customization').update(updates).eq('client_id', client_id).execute()
        
        log_activity(client_id, None, 'favicon_uploaded', 'Custom favicon uploaded')
        
        return jsonify({
            'message': 'Favicon uploaded successfully',
            'favicon_url': favicon_url,
            'filename': filename
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to upload favicon: {str(e)}'}), 500

@client_bp.route('/customization/favicon/<filename>', methods=['GET'])
def serve_favicon(filename):
    """Serve uploaded favicon files"""
    try:
        upload_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads', 'favicons')
        return send_from_directory(upload_dir, filename)
    except Exception as e:
        return jsonify({'error': f'Favicon not found: {str(e)}'}), 404

# ============= ASSETS MANAGEMENT =============

@client_bp.route('/assets', methods=['GET'])
@client_admin_required
def get_assets():
    """Get client trading assets"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        response = supabase.table('client_assets').select('*').eq('client_id', client_id).order('sort_order').execute()
        
        return jsonify({
            'assets': response.data if response.data else [],
            'total': len(response.data) if response.data else 0
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch assets: {str(e)}'}), 500

@client_bp.route('/assets', methods=['POST'])
@client_admin_required
def create_asset():
    """Add new trading asset"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        data = request.get_json()
        
        if 'asset_symbol' not in data:
            return jsonify({'error': 'asset_symbol required'}), 400
        
        supabase = get_supabase()
        
        new_asset = {
            'client_id': client_id,
            'asset_symbol': data['asset_symbol'].upper(),
            'display_name': data.get('display_name', data['asset_symbol']),
            'is_active': data.get('is_active', True),
            'sort_order': data.get('sort_order', 0)
        }
        
        response = supabase.table('client_assets').insert(new_asset).execute()
        
        if response.data:
            log_activity(client_id, None, 'asset_created', f"Asset {data['asset_symbol']} added")
            return jsonify(response.data[0]), 201
        
        return jsonify({'error': 'Failed to create asset'}), 500
    except Exception as e:
        return jsonify({'error': f'Failed to create asset: {str(e)}'}), 500

@client_bp.route('/assets/<asset_id>', methods=['PUT'])
@client_admin_required
def update_asset(asset_id):
    """Update trading asset"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        data = request.get_json()
        
        updates = {}
        if 'display_name' in data:
            updates['display_name'] = data['display_name']
        if 'is_active' in data:
            updates['is_active'] = data['is_active']
        if 'sort_order' in data:
            updates['sort_order'] = data['sort_order']
        
        if updates:
            response = supabase.table('client_assets').update(updates).eq('id', asset_id).eq('client_id', client_id).execute()
            
            if response.data:
                log_activity(client_id, None, 'asset_updated', f"Asset {asset_id} updated")
                return jsonify(response.data[0]), 200
        
        return jsonify({'error': 'No updates provided'}), 400
    except Exception as e:
        return jsonify({'error': f'Failed to update asset: {str(e)}'}), 500

@client_bp.route('/assets/<asset_id>', methods=['DELETE'])
@client_admin_required
def delete_asset(asset_id):
    """Delete trading asset"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        response = supabase.table('client_assets').delete().eq('id', asset_id).eq('client_id', client_id).execute()
        
        log_activity(client_id, None, 'asset_deleted', f"Asset {asset_id} deleted")
        
        return jsonify({'message': 'Asset deleted successfully'}), 200
    except Exception as e:
        return jsonify({'error': f'Failed to delete asset: {str(e)}'}), 500

# ============= CONFLUENCE SETTINGS =============

@client_bp.route('/confluence', methods=['GET'])
@client_admin_required
def get_confluence_settings():
    """Get confluence settings"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        response = supabase.table('client_confluence_settings').select('*').eq('client_id', client_id).execute()
        
        if not response.data:
            # ✅ Padrão aumentado para 4 confluências (assertividade 82%+)
            default_settings = {'client_id': client_id, 'min_confluences': 4}
            created = supabase.table('client_confluence_settings').insert(default_settings).execute()
            return jsonify(created.data[0] if created.data else {}), 200
        
        return jsonify(response.data[0]), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch confluence settings: {str(e)}'}), 500

@client_bp.route('/confluence', methods=['PUT'])
@client_admin_required
def update_confluence_settings():
    """Update confluence settings"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        data = request.get_json()
        
        updates = {'updated_at': datetime.now(timezone(timedelta(hours=-3))).isoformat()}
        
        allowed_fields = [
            'min_confluences', 'rsi_enabled', 'rsi_overbought', 'rsi_oversold',
            'macd_enabled', 'ema_enabled', 'ema_fast', 'ema_slow',
            'bollinger_enabled', 'bollinger_period', 'bollinger_std_dev',
            'fibonacci_enabled', 'volume_enabled'
        ]
        
        for field in allowed_fields:
            if field in data:
                updates[field] = data[field]
        
        response = supabase.table('client_confluence_settings').update(updates).eq('client_id', client_id).execute()
        
        log_activity(client_id, None, 'confluence_updated', 'Confluence settings updated')
        
        return jsonify(response.data[0] if response.data else {}), 200
    except Exception as e:
        return jsonify({'error': f'Failed to update confluence settings: {str(e)}'}), 500

# ============= TOKENS MANAGEMENT =============

@client_bp.route('/tokens', methods=['GET'])
@client_admin_required
def get_tokens():
    """Get all tokens for client"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        response = supabase.table('access_tokens').select('*').eq('client_id', client_id).order('created_at', desc=True).execute()
        
        tokens = response.data if response.data else []
        active_count = len([t for t in tokens if t.get('is_active', False)])
        
        return jsonify({
            'tokens': tokens,
            'total': len(tokens),
            'active': active_count
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch tokens: {str(e)}'}), 500

@client_bp.route('/tokens', methods=['POST'])
@client_admin_required
def create_token():
    """Create new access token"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        
        client_response = supabase.table('white_label_clients').select('max_tokens, current_token_count').eq('id', client_id).execute()
        
        if not client_response.data:
            return jsonify({'error': 'Client not found'}), 404
        
        client = client_response.data[0]
        
        if client.get('current_token_count', 0) >= client.get('max_tokens', 100):
            return jsonify({'error': f"Token limit reached ({client.get('max_tokens', 100)})"}), 400
        
        data = request.get_json()
        
        token_string = f"tok_{secrets.token_urlsafe(32)}"
        
        # Robust fallback: try token_value first, fallback to token if needed
        new_token = {
            'client_id': client_id,
            'token_name': data.get('token_name', f'Token-{client.get("current_token_count", 0) + 1}'),
            'expires_at': data.get('expires_at'),
            'device_limit': data.get('device_limit', 1)
        }
        
        # Try with token_value first (correct schema)
        try:
            new_token['token_value'] = token_string
            response = supabase.table('access_tokens').insert(new_token).execute()
        except Exception as e:
            # Fallback to old 'token' column if token_value doesn't exist
            if 'token_value' in str(e):
                del new_token['token_value']
                new_token['token'] = token_string
                response = supabase.table('access_tokens').insert(new_token).execute()
            else:
                raise
        
        if response.data:
            log_activity(client_id, response.data[0]['id'], 'token_created', f"Token {response.data[0]['token_name']} created")
            return jsonify(response.data[0]), 201
        
        return jsonify({'error': 'Failed to create token'}), 500
    except Exception as e:
        return jsonify({'error': f'Failed to create token: {str(e)}'}), 500

@client_bp.route('/tokens/<token_id>', methods=['DELETE'])
@client_admin_required
def delete_token(token_id):
    """Delete/deactivate a token"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        
        response = supabase.table('access_tokens').select('token_name').eq('id', token_id).eq('client_id', client_id).execute()
        
        if not response.data:
            return jsonify({'error': 'Token not found'}), 404
        
        token_name = response.data[0].get('token_name', 'Unknown')
        
        supabase.table('access_tokens').update({'is_active': False}).eq('id', token_id).execute()
        
        log_activity(client_id, token_id, 'token_deleted', f'Token {token_name} deactivated')
        
        return jsonify({'message': 'Token deactivated'}), 200
    except Exception as e:
        return jsonify({'error': f'Failed to delete token: {str(e)}'}), 500

@client_bp.route('/tokens/<token_id>/toggle', methods=['PUT'])
@client_admin_required
def toggle_token(token_id):
    """Toggle token active status"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        
        response = supabase.table('access_tokens').select('*').eq('id', token_id).eq('client_id', client_id).execute()
        
        if not response.data:
            return jsonify({'error': 'Token not found'}), 404
        
        token = response.data[0]
        new_status = not token.get('is_active', False)
        
        update_response = supabase.table('access_tokens').update({'is_active': new_status}).eq('id', token_id).execute()
        
        status = 'activated' if new_status else 'deactivated'
        log_activity(client_id, token_id, 'token_status_changed', f"Token {token.get('token_name', 'Unknown')} {status}")
        
        return jsonify(update_response.data[0] if update_response.data else {}), 200
    except Exception as e:
        return jsonify({'error': f'Failed to toggle token: {str(e)}'}), 500
