"""
Rotas para End Users (acesso via token)
Sinais de trading, histórico, operações
"""
from flask import Blueprint, request, jsonify
from functools import wraps
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from db_client import get_supabase
from services.binance_service import get_binance_service
from services.technical_analysis import TechnicalAnalysis
from services.binary_options_analysis import BinaryOptionsAnalysis
from datetime import datetime, timezone, timedelta
import logging

signals_bp = Blueprint('signals', __name__)
logger = logging.getLogger(__name__)

def token_required(f):
    """Decorator para verificar acesso via token ou cliente admin"""
    @wraps(f)
    @jwt_required()
    def decorated(*args, **kwargs):
        # Use claims completos (additional_claims) em vez de identity (string)
        try:
            claims = get_jwt()
            logger.debug(f"Token claims: {claims}")
            
            # Verificar se o role está presente
            role = claims.get('role')
            if not role:
                logger.error(f"Token sem role definido. Claims: {claims}")
                return jsonify({'error': 'Acesso negado: Token inválido'}), 403
            
            # Permitir tanto token_user quanto client (admin do cliente)
            if role not in ['token_user', 'client']:
                logger.warning(f"Tentativa de acesso com role incorreto: {role}. Claims: {claims}")
                return jsonify({'error': 'Acesso negado: Permissão insuficiente'}), 403
            
            return f(*args, **kwargs)
        except Exception as e:
            logger.error(f"Erro ao verificar token: {e}")
            return jsonify({'error': 'Erro ao validar autenticação'}), 500
    return decorated

@signals_bp.route('/analyze/<symbol>', methods=['GET'])
@token_required
def analyze_symbol(symbol):
    """
    Analisa um ativo e retorna todos os indicadores + análise
    """
    try:
        # Claims com role/client_id/token_id
        claims = get_jwt()
        token_id = claims.get('token_id')
        client_id = claims.get('client_id')
        
        if not client_id:
            logger.error(f"Client ID não encontrado nos claims: {claims}")
            return jsonify({'error': 'Client ID não encontrado no token'}), 400
        
        supabase = get_supabase()
        binance = get_binance_service()
        
        # Validar se o ativo está cadastrado e ativo para o cliente
        asset_symbol_upper = symbol.upper()
        asset_check = supabase.table('client_assets')\
            .select('id')\
            .eq('client_id', client_id)\
            .eq('asset_symbol', asset_symbol_upper)\
            .eq('is_active', True)\
            .execute()
        
        if not asset_check.data:
            return jsonify({'error': f'Ativo {symbol} não está cadastrado ou não está ativo no painel'}), 403
        
        # Obter configurações de confluência do cliente
        result = supabase.table('client_confluence_settings').select('*').eq('client_id', client_id).execute()
        
        if not result.data:
            return jsonify({'error': 'Configurações não encontradas'}), 404
        
        confluence_settings = result.data[0]
        
        # Obter intervalo da query (padrão: 1h)
        interval = request.args.get('interval', '1h')
        
        # Buscar dados do TradingView (via Binance API)
        klines = binance.get_klines(symbol, interval=interval, limit=100)
        current_price = binance.get_current_price(symbol)
        
        # Extrair preços e volumes
        closes = [float(k[4]) for k in klines]
        highs = [float(k[2]) for k in klines]
        lows = [float(k[3]) for k in klines]
        volumes = [float(k[5]) for k in klines]
        
        # Calcular indicadores
        rsi = TechnicalAnalysis.calculate_rsi(closes, period=14)
        ema_fast = TechnicalAnalysis.calculate_ema(closes, confluence_settings['ema_fast'])
        ema_slow = TechnicalAnalysis.calculate_ema(closes, confluence_settings['ema_slow'])
        macd = TechnicalAnalysis.calculate_macd(closes)
        bollinger = TechnicalAnalysis.calculate_bollinger_bands(
            closes, 
            period=confluence_settings['bollinger_period'],
            std_dev=float(confluence_settings['bollinger_std_dev'])
        )
        fibonacci = TechnicalAnalysis.calculate_fibonacci_levels(max(highs[-50:]), min(lows[-50:]))
        volume_analysis = TechnicalAnalysis.analyze_volume(volumes)
        
        # Montar objeto de indicadores
        indicators = {
            'current_price': current_price,
            'rsi': rsi,
            'ema_fast': ema_fast,
            'ema_slow': ema_slow,
            'macd': macd,
            'bollinger': bollinger,
            'fibonacci': fibonacci,
            'volume': volume_analysis
        }
        
        # Gerar análise
        signal_type, confluences_met, confidence = TechnicalAnalysis.get_signal_from_indicators(
            indicators, 
            confluence_settings
        )
        
        # Calcular entry, target e stop loss
        entry_price = current_price
        
        if signal_type == 'Comprar':
            target_price = entry_price * 1.02  # +2%
            stop_loss = entry_price * 0.99     # -1%
        elif signal_type == 'Venda':
            target_price = entry_price * 0.98  # -2%
            stop_loss = entry_price * 1.01     # +1%
        else:
            target_price = entry_price
            stop_loss = entry_price
        
        # Salvar no histórico se for uma análise válida
        if signal_type in ['Comprar', 'Venda']:
            signal_data = {
                'client_id': client_id,
                'token_id': token_id,
                'asset_symbol': symbol,
                'timeframe': interval,
                'signal_type': signal_type,
                'confluences_met': confluences_met,
                'confidence_score': confidence,
                'entry_price': entry_price,
                'target_price': target_price,
                'stop_loss': stop_loss,
                'outcome': 'pending',
                'indicators_data': indicators
            }
            
            supabase.table('signal_history').insert(signal_data).execute()
        
        return jsonify({
            'symbol': symbol,
            'interval': interval,
            'signal': {
                'type': signal_type,
                'confluences_met': confluences_met,
                'confidence_score': confidence,
                'entry_price': entry_price,
                'target_price': target_price,
                'stop_loss': stop_loss
            },
            'indicators': indicators,
            'timestamp': datetime.now(timezone(timedelta(hours=-3))).isoformat()
        })
        
    except Exception as e:
        logger.error(f"Erro ao analisar {symbol}: {e}")
        return jsonify({'error': str(e)}), 500

@signals_bp.route('/history', methods=['GET'])
@token_required
def get_signal_history():
    """Retorna histórico de sinais do usuário"""
    try:
        claims = get_jwt()
        token_id = claims.get('token_id')
        
        limit = int(request.args.get('limit', 50))
        
        supabase = get_supabase()
        result = supabase.table('signal_history')\
            .select('*')\
            .eq('token_id', token_id)\
            .order('created_at', desc=True)\
            .limit(limit)\
            .execute()
        
        return jsonify({
            'signals': result.data,
            'count': len(result.data)
        })
        
    except Exception as e:
        logger.error(f"Erro ao buscar histórico: {e}")
        return jsonify({'error': str(e)}), 500

@signals_bp.route('/stats', methods=['GET'])
@token_required
def get_stats():
    """Estatísticas do usuário"""
    try:
        claims = get_jwt()
        token_id = claims.get('token_id')
        
        supabase = get_supabase()
        
        # Total de sinais
        result = supabase.table('signal_history')\
            .select('*', count='exact')\
            .eq('token_id', token_id)\
            .execute()
        
        total_signals = result.count if hasattr(result, 'count') else len(result.data)
        
        # Sinais por tipo
        calls = len([s for s in result.data if s['signal_type'] == 'Comprar'])
        puts = len([s for s in result.data if s['signal_type'] == 'Venda'])
        
        # Win rate
        wins = len([s for s in result.data if s['outcome'] == 'win'])
        losses = len([s for s in result.data if s['outcome'] == 'loss'])
        total_closed = wins + losses
        win_rate = (wins / total_closed * 100) if total_closed > 0 else 0
        
        return jsonify({
            'total_signals': total_signals,
            'calls': calls,
            'puts': puts,
            'wins': wins,
            'losses': losses,
            'win_rate': round(win_rate, 2),
            'pending': total_signals - total_closed
        })
        
    except Exception as e:
        logger.error(f"Erro ao buscar estatísticas: {e}")
        return jsonify({'error': str(e)}), 500

@signals_bp.route('/assets', methods=['GET'])
@token_required
def get_available_assets():
    """Lista ativos disponíveis para o cliente"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        if not client_id:
            logger.error(f"Client ID não encontrado nos claims: {claims}")
            return jsonify({'error': 'Client ID não encontrado no token'}), 400
        
        supabase = get_supabase()
        result = supabase.table('client_assets')\
            .select('*')\
            .eq('client_id', client_id)\
            .eq('is_active', True)\
            .order('sort_order')\
            .execute()
        
        return jsonify({
            'assets': result.data if result.data else []
        })
        
    except Exception as e:
        logger.error(f"Erro ao buscar ativos: {e}")
        return jsonify({'error': str(e)}), 500

@signals_bp.route('/binance/klines', methods=['GET'])
@token_required
def proxy_klines():
    """Proxy para buscar klines da Binance (evita CORS)"""
    try:
        symbol = request.args.get('symbol', '').upper()
        interval = request.args.get('interval', '1h')
        limit = int(request.args.get('limit', 100))
        
        if not symbol:
            return jsonify({'error': 'Symbol parameter required'}), 400
        
        # Remover barra se existir (ex: ADA/USDT -> ADAUSDT)
        symbol = symbol.replace('/', '')
        
        binance = get_binance_service()
        klines = binance.get_klines(symbol, interval, limit)
        
        # Formatar resposta no formato esperado pelo frontend
        formatted_klines = [
            {
                'time': k[0],
                'open': float(k[1]),
                'high': float(k[2]),
                'low': float(k[3]),
                'close': float(k[4]),
                'volume': float(k[5])
            }
            for k in klines
        ]
        
        return jsonify(formatted_klines)
    except Exception as e:
        logger.error(f"Erro ao buscar klines: {e}")
        return jsonify({'error': str(e)}), 500

@signals_bp.route('/binance/price', methods=['GET'])
@token_required
def proxy_price():
    """Proxy para buscar preço atual da Binance (evita CORS)"""
    try:
        symbol = request.args.get('symbol', '').upper()
        
        if not symbol:
            return jsonify({'error': 'Symbol parameter required'}), 400
        
        # Remover barra se existir
        symbol = symbol.replace('/', '')
        
        binance = get_binance_service()
        price = binance.get_current_price(symbol)
        
        return jsonify({'price': price})
    except Exception as e:
        logger.error(f"Erro ao buscar preço: {e}")
        return jsonify({'error': str(e)}), 500

@signals_bp.route('/customization', methods=['GET'])
@token_required
def get_customization():
    """Retorna personalização do cliente (tema, logo, etc)"""
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        
        supabase = get_supabase()
        default_logo_url = os.environ.get('DEFAULT_LOGO_URL') or 'https://lovely-heliotrope-90c026.netlify.app/logo-vision.png'
        
        # Buscar customização
        custom_result = supabase.table('client_customization')\
            .select('*')\
            .eq('client_id', client_id)\
            .execute()
        
        # Buscar dados do cliente
        client_result = supabase.table('white_label_clients')\
            .select('company_name, iframe_url')\
            .eq('id', client_id)\
            .execute()
        
        if not custom_result.data or not client_result.data:
            return jsonify({'error': 'Configurações não encontradas'}), 404
        
        customization = custom_result.data[0]
        client = client_result.data[0]

        # Garantir logo_url sempre presente (persistir no banco quando estiver vazio/nulo)
        if not customization.get('logo_url'):
            customization['logo_url'] = default_logo_url
            supabase.table('client_customization').update({
                'logo_url': default_logo_url
            }).eq('client_id', client_id).execute()
        
        return jsonify({
            'customization': customization,
            'company_name': client['company_name'],
            'iframe_url': client['iframe_url']
        })
        
    except Exception as e:
        logger.error(f"Erro ao buscar personalização: {e}")
        return jsonify({'error': str(e)}), 500

@signals_bp.route('/binance/symbols', methods=['GET'])
@token_required
def get_binance_symbols():
    """Lista todos os símbolos disponíveis na Binance"""
    try:
        binance = get_binance_service()
        
        # Buscar informações da exchange
        path = "/exchangeInfo"
        data = binance._make_request_with_retry(path, {}, timeout=10)
        
        # Extrair apenas símbolos USDT (mais comuns para opções binárias)
        symbols = [
            s['symbol'] for s in data['symbols']
            if s['status'] == 'TRADING' and s['symbol'].endswith('USDT')
        ]
        
        # Ordenar alfabeticamente
        symbols.sort()
        
        return jsonify({
            'symbols': symbols,
            'total': len(symbols)
        })
    except Exception as e:
        logger.error(f"Erro ao buscar símbolos: {e}")
        # Retornar lista popular em caso de erro
        popular_pairs = [
            'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'ADAUSDT', 'DOGEUSDT',
            'XRPUSDT', 'DOTUSDT', 'UNIUSDT', 'LTCUSDT', 'LINKUSDT',
            'SOLUSDT', 'MATICUSDT', 'AVAXUSDT', 'ATOMUSDT', 'ETCUSDT'
        ]
        return jsonify({
            'symbols': popular_pairs,
            'total': len(popular_pairs),
            'fallback': True
        })

@signals_bp.route('/binance/validate', methods=['GET'])
@token_required
def validate_binance_symbol():
    """Valida se um símbolo existe na Binance"""
    try:
        symbol = request.args.get('symbol', '').upper()
        
        if not symbol:
            return jsonify({'valid': False, 'message': 'Símbolo não fornecido'}), 400
        
        # Remover barra se existir
        symbol = symbol.replace('/', '')
        
        binance = get_binance_service()
        is_valid = binance.validate_symbol(symbol)
        
        if is_valid:
            # Buscar informações adicionais do símbolo
            try:
                price = binance.get_current_price(symbol)
                return jsonify({
                    'valid': True,
                    'symbol': symbol,
                    'current_price': price,
                    'message': 'Símbolo válido e ativo na Binance'
                })
            except:
                return jsonify({
                    'valid': True,
                    'symbol': symbol,
                    'message': 'Símbolo encontrado na Binance'
                })
        else:
            return jsonify({
                'valid': False,
                'symbol': symbol,
                'message': f'Símbolo {symbol} não encontrado na Binance. Verifique a digitação.'
            })
    except Exception as e:
        logger.error(f"Erro ao validar símbolo: {e}")
        return jsonify({
            'valid': False,
            'message': f'Erro ao validar: {str(e)}'
        }), 500

@signals_bp.route('/analyze-binary/<symbol>', methods=['GET'])
@token_required
def analyze_binary_options(symbol):
    """
    Análise multi-timeframe otimizada para opções binárias de 1 minuto
    
    Retorna sinal com alta assertividade baseado em 4 timeframes:
    - 1h: Tendência principal
    - 15m: Momentum
    - 5m: Setup
    - 1m: Trigger preciso
    """
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        token_id = claims.get('token_id')
        
        if not client_id:
            return jsonify({'error': 'Client ID não encontrado'}), 400
        
        # Validar se o ativo está cadastrado
        supabase = get_supabase()
        asset_symbol_upper = symbol.upper()
        asset_check = supabase.table('client_assets')\
            .select('id')\
            .eq('client_id', client_id)\
            .eq('asset_symbol', asset_symbol_upper)\
            .eq('is_active', True)\
            .execute()
        
        if not asset_check.data:
            return jsonify({'error': f'Ativo {symbol} não cadastrado ou inativo'}), 403
        
        # Buscar configurações de confluência do cliente
        confluence_result = supabase.table('client_confluence_settings').select('*').eq('client_id', client_id).execute()
        
        confluence_settings = None
        if confluence_result.data:
            confluence_settings = confluence_result.data[0]
            logger.info(f"Usando configurações de confluência do cliente: min={confluence_settings.get('min_confluences', 3)}")
        else:
            logger.warning(f"Configurações de confluência não encontradas para client_id={client_id}, usando padrão")
        
        # Executar análise otimizada
        binance = get_binance_service()
        result = BinaryOptionsAnalysis.analyze_for_binary_options(asset_symbol_upper, binance, confluence_settings)
        
        # Salvar no histórico se houver sinal válido
        if result['has_signal']:
            signal_data = {
                'client_id': client_id,
                'token_id': token_id,
                'asset_symbol': asset_symbol_upper,
                'timeframe': '1m',
                'signal_type': result['signal_type'],
                'confluences_met': result['confluences_count'],
                'confidence_score': result['confidence'],
                'entry_price': result['current_price'],
                'outcome': 'pending',
                'indicators_data': result['timeframe_analysis']
            }
            
            try:
                supabase.table('signal_history').insert(signal_data).execute()
                logger.info(f"Sinal salvo no histórico: {asset_symbol_upper} - {result['signal_type']}")
            except Exception as e:
                logger.warning(f"Erro ao salvar no histórico: {e}")
        
        return jsonify(result), 200
        
    except Exception as e:
        logger.error(f"Erro na análise de opções binárias para {symbol}: {e}")
        return jsonify({'error': str(e)}), 500

@signals_bp.route('/analyze-binary-all', methods=['GET'])
@token_required
def analyze_all_binary_options():
    """
    🎯 NOVO: Analisa TODOS os ativos cadastrados e retorna o MELHOR sinal
    
    Benefícios:
    - Reduz número de cliques necessários
    - Evita rate limiting (usa cache)
    - Maior probabilidade de encontrar sinais válidos
    - Retorna estatísticas de análise
    
    🎯 PERFIL DO INVESTIDOR:
    - Recebe perfil via query param (conservador/moderado/arrojado)
    - Ajusta min_confluences e min_confidence dinamicamente
    """
    try:
        claims = get_jwt()
        client_id = claims.get('client_id')
        token_id = claims.get('token_id')
        
        if not client_id:
            return jsonify({'error': 'Client ID não encontrado'}), 400
        
        # Ler perfil do investidor da query string (padrão: moderado)
        profile = request.args.get('profile', 'moderado').lower()
        
        if profile not in ['conservador', 'moderado', 'agressivo']:
            profile = 'moderado'  # Fallback para padrão
        
        logger.info(f"🎯 Análise com perfil: {profile}")
        
        # Mapear perfil para configurações
        profile_configs = {
            'conservador': {
                'min_confluences': 5,
                'min_confidence': 85
            },
            'moderado': {
                'min_confluences': 3,
                'min_confidence': 75
            },
            'agressivo': {
                'min_confluences': 2,
                'min_confidence': 65
            }
        }
        
        supabase = get_supabase()
        
        # Buscar TODOS os ativos ativos do cliente
        assets_result = supabase.table('client_assets')\
            .select('asset_symbol')\
            .eq('client_id', client_id)\
            .eq('is_active', True)\
            .execute()
        
        if not assets_result.data or len(assets_result.data) == 0:
            return jsonify({'error': 'Nenhum ativo cadastrado. Por favor, cadastre ativos no painel admin.'}), 404
        
        symbols = [asset['asset_symbol'].upper() for asset in assets_result.data]
        
        logger.info(f"Analisando {len(symbols)} ativos para client_id={client_id}: {symbols}")
        
        # Buscar configurações de confluência do cliente (se existirem)
        confluence_result = supabase.table('client_confluence_settings').select('*').eq('client_id', client_id).execute()
        
        if confluence_result.data:
            confluence_settings = confluence_result.data[0]
        else:
            confluence_settings = {}
        
        # Sobrescrever com configurações do perfil
        confluence_settings['min_confluences'] = profile_configs[profile]['min_confluences']
        min_confidence = profile_configs[profile]['min_confidence']
        
        logger.info(f"📊 Configurações: min_confluences={confluence_settings['min_confluences']}, min_confidence={min_confidence}")
        
        # Executar análise de todos os ativos em paralelo
        binance = get_binance_service()
        result = BinaryOptionsAnalysis.analyze_multiple_assets(
            symbols, 
            binance, 
            confluence_settings,
            max_workers=5,  # Limite de 5 análises paralelas
            min_confidence=min_confidence  # Passar min_confidence
        )
        
        # Se encontrou sinal válido, salvar no histórico
        if result.get('has_signal') and result.get('best_result'):
            best = result['best_result']
            
            signal_data = {
                'client_id': client_id,
                'token_id': token_id,
                'asset_symbol': best['symbol'],
                'timeframe': '1m',
                'signal_type': best['signal_type'],
                'confluences_met': best['confluences_count'],
                'confidence_score': best['confidence'],
                'entry_price': best['current_price'],
                'outcome': 'pending',
                'indicators_data': best.get('timeframe_analysis', {})
            }
            
            try:
                supabase.table('signal_history').insert(signal_data).execute()
                logger.info(f"Sinal salvo no histórico: {best['symbol']} - {best['signal_type']}")
            except Exception as e:
                logger.warning(f"Erro ao salvar no histórico: {e}")
        
        # Formatar resposta para compatibilidade com frontend
        if result.get('has_signal'):
            best = result['best_result']
            response = {
                'has_signal': True,
                'signal_type': best['signal_type'],
                'confidence': best['confidence'],
                'confluences_count': best['confluences_count'],
                'confluences': best.get('confluences', []),
                'analyses': best.get('analyses', []),
                'timeframe_analysis': best.get('timeframe_analysis', {}),
                'candle_patterns': best.get('candle_patterns', []),
                'entry_timing': best.get('entry_timing', {}),
                'current_price': best.get('current_price', 0),
                'timestamp': best.get('timestamp', datetime.now(timezone(timedelta(hours=-3))).isoformat()),
                'symbol': best['symbol'],
                'statistics': result['statistics']
            }
        else:
            # Sem sinal válido
            best = result.get('best_result', {})
            response = {
                'has_signal': False,
                'signal_type': 'NEUTRAL',
                'confidence': best.get('confidence', 0),
                'confluences_count': best.get('confluences_count', 0),
                'confluences': best.get('confluences', []),
                'analyses': best.get('analyses', []),
                'timestamp': datetime.now(timezone(timedelta(hours=-3))).isoformat(),
                'symbol': best.get('symbol', 'N/A'),
                'statistics': result.get('statistics', {})
            }
        
        return jsonify(response), 200
        
    except Exception as e:
        logger.error(f"Erro na análise de múltiplos ativos: {e}")
        return jsonify({'error': str(e)}), 500
