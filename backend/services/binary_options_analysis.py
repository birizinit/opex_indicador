"""
Análise Técnica Especializada para Opções Binárias de 1 Minuto
Implementa estratégia multi-timeframe para alta assertividade
"""
from typing import Dict, List, Tuple, Optional
from services.technical_analysis import TechnicalAnalysis
from services.binance_service import BinanceService
from datetime import datetime, timezone, timedelta
from utils.time_helpers import BRAZIL_TZ, next_minute_at_zero_seconds
import logging
import concurrent.futures
import time

logger = logging.getLogger(__name__)

class BinaryOptionsAnalysis:
    """
    Análise multi-timeframe otimizada para operações de 1 minuto
    
    Estratégia:
    - 1h: Tendência principal (direção macro)
    - 15m: Momentum intermediário (força do movimento)
    - 5m: Setup de entrada (condições favoráveis)
    - 1m: Trigger exato (momento preciso de entrada)
    """
    
    @staticmethod
    def analyze_multiple_assets(
        symbols: List[str], 
        binance_service: BinanceService, 
        confluence_settings: Dict = None,
        max_workers: int = 5,
        min_confidence: int = 75
    ) -> Dict:
        """
        Analisa múltiplos ativos em paralelo e retorna o melhor sinal
        
        Args:
            symbols: Lista de símbolos para analisar
            binance_service: Instância do serviço Binance
            confluence_settings: Configurações de confluência do cliente
            max_workers: Número máximo de análises paralelas (padrão: 5)
            min_confidence: Confiança mínima exigida (padrão: 75 - moderado)
            
        Returns:
            Dict com melhor sinal encontrado + estatísticas de análise
        """
        try:
            logger.info(f"Iniciando análise de {len(symbols)} ativos em paralelo")
            start_time = time.time()
            
            results = []
            errors = []
            
            def analyze_single_asset(symbol: str) -> Optional[Dict]:
                """Analisa um único ativo com tratamento de erro"""
                try:
                    # Pequeno delay entre requisições para evitar rate limit
                    time.sleep(0.2)
                    result = BinaryOptionsAnalysis.analyze_for_binary_options(
                        symbol, 
                        binance_service, 
                        confluence_settings,
                        min_confidence=min_confidence
                    )
                    result['symbol'] = symbol
                    return result
                except Exception as e:
                    logger.warning(f"Erro ao analisar {symbol}: {e}")
                    errors.append({'symbol': symbol, 'error': str(e)})
                    return None
            
            # Executar análises em paralelo (com limite de workers)
            with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as executor:
                future_to_symbol = {
                    executor.submit(analyze_single_asset, symbol): symbol 
                    for symbol in symbols
                }
                
                for future in concurrent.futures.as_completed(future_to_symbol):
                    result = future.result()
                    if result:
                        results.append(result)
            
            elapsed_time = time.time() - start_time
            logger.info(f"Análise de {len(symbols)} ativos concluída em {elapsed_time:.2f}s")
            
            # Filtrar apenas sinais válidos
            valid_signals = [r for r in results if r.get('has_signal', False)]
            
            # Se não houver sinais válidos, retornar o melhor resultado neutro
            if not valid_signals:
                logger.info(f"Nenhum sinal válido encontrado em {len(results)} ativos analisados")
                
                # Ordenar por confiança (do maior para o menor)
                sorted_results = sorted(results, key=lambda x: x.get('confidence', 0), reverse=True)
                
                best_neutral = sorted_results[0] if sorted_results else None
                
                if best_neutral:
                    return {
                        'has_signal': False,
                        'best_result': best_neutral,
                        'statistics': {
                            'total_analyzed': len(symbols),
                            'successful_analyses': len(results),
                            'failed_analyses': len(errors),
                            'valid_signals_found': 0,
                            'elapsed_time_seconds': round(elapsed_time, 2)
                        },
                        'all_results': results[:10],  # Top 10 para debug
                        'errors': errors
                    }
                else:
                    return {
                        'has_signal': False,
                        'error': 'Nenhum ativo pôde ser analisado com sucesso',
                        'statistics': {
                            'total_analyzed': len(symbols),
                            'successful_analyses': 0,
                            'failed_analyses': len(errors),
                            'elapsed_time_seconds': round(elapsed_time, 2)
                        },
                        'errors': errors
                    }
            
            # Ordenar sinais válidos por confiança (do maior para o menor)
            valid_signals.sort(key=lambda x: x.get('confidence', 0), reverse=True)
            
            # Retornar o melhor sinal
            best_signal = valid_signals[0]
            
            logger.info(
                f"✅ Melhor sinal: {best_signal['symbol']} - "
                f"{best_signal['signal_type']} - "
                f"Confiança: {best_signal['confidence']}% - "
                f"Confluências: {best_signal['confluences_count']}"
            )
            
            return {
                'has_signal': True,
                'best_result': best_signal,
                'statistics': {
                    'total_analyzed': len(symbols),
                    'successful_analyses': len(results),
                    'failed_analyses': len(errors),
                    'valid_signals_found': len(valid_signals),
                    'elapsed_time_seconds': round(elapsed_time, 2)
                },
                'top_signals': valid_signals[:5],  # Top 5 melhores sinais
                'all_results': results[:10],  # Top 10 para debug
                'errors': errors
            }
            
        except Exception as e:
            logger.error(f"Erro na análise de múltiplos ativos: {e}")
            raise
    
    @staticmethod
    def analyze_for_binary_options(
        symbol: str, 
        binance_service: BinanceService, 
        confluence_settings: Dict = None,
        min_confidence: int = 75
    ) -> Dict:
        """
        Executa análise completa multi-timeframe para opções binárias
        
        Args:
            symbol: Par de moedas (ex: BTCUSDT)
            binance_service: Instância do serviço Binance
            confluence_settings: Configurações de confluência do cliente (opcional)
            min_confidence: Confiança mínima exigida (padrão: 75 - moderado)
            
        Returns:
            Dict com análise completa, sinal e confluências
        """
        try:
            logger.info(f"Iniciando análise multi-timeframe para {symbol}")
            
            # Usar configurações padrão se não fornecidas
            if confluence_settings is None:
                confluence_settings = {
                    'min_confluences': 3,  # ✅ REDUZIDO DE 4 PARA 3 (mais flexível)
                    'rsi_enabled': True,
                    'rsi_oversold': 30,
                    'rsi_overbought': 70,
                    'macd_enabled': True,
                    'bollinger_enabled': True,
                    'volume_enabled': True
                }
            
            # Extrair configurações
            min_confluences = confluence_settings.get('min_confluences', 3)  # ✅ PADRÃO REDUZIDO PARA 3
            rsi_enabled = confluence_settings.get('rsi_enabled', True)
            rsi_oversold = confluence_settings.get('rsi_oversold', 30)
            rsi_overbought = confluence_settings.get('rsi_overbought', 70)
            macd_enabled = confluence_settings.get('macd_enabled', True)
            bollinger_enabled = confluence_settings.get('bollinger_enabled', True)
            volume_enabled = confluence_settings.get('volume_enabled', True)
            
            # ========== 1. TENDÊNCIA PRINCIPAL (1h) ==========
            klines_1h = binance_service.get_klines(symbol, '1h', 24)
            closes_1h = [float(k[4]) for k in klines_1h]
            
            ema_20_1h = TechnicalAnalysis.calculate_ema(closes_1h, 20)
            ema_50_1h = TechnicalAnalysis.calculate_ema(closes_1h, 50)
            
            # Determinar tendência principal
            main_trend = 'UPTREND' if ema_20_1h > ema_50_1h else 'DOWNTREND'
            trend_strength = abs(ema_20_1h - ema_50_1h) / ema_50_1h * 100
            
            logger.debug(f"Tendência 1h: {main_trend} (força: {trend_strength:.2f}%)")
            
            # ========== 2. MOMENTUM (15m) ==========
            klines_15m = binance_service.get_klines(symbol, '15m', 20)
            closes_15m = [float(k[4]) for k in klines_15m]
            volumes_15m = [float(k[5]) for k in klines_15m]
            
            rsi_15m = TechnicalAnalysis.calculate_rsi(closes_15m, 14)
            macd_15m = TechnicalAnalysis.calculate_macd(closes_15m)
            
            momentum = 'STRONG' if abs(macd_15m['histogram']) > 0.5 else 'MODERATE' if abs(macd_15m['histogram']) > 0.2 else 'WEAK'
            
            logger.debug(f"Momentum 15m: {momentum} (RSI: {rsi_15m:.1f}, MACD hist: {macd_15m['histogram']:.4f})")
            
            # ========== 3. SETUP (5m) ==========
            klines_5m = binance_service.get_klines(symbol, '5m', 50)
            closes_5m = [float(k[4]) for k in klines_5m]
            highs_5m = [float(k[2]) for k in klines_5m]
            lows_5m = [float(k[3]) for k in klines_5m]
            
            bb_5m = TechnicalAnalysis.calculate_bollinger_bands(closes_5m, 20, 2)
            current_price = closes_5m[-1]
            
            # Posição nas Bollinger Bands (0-100%)
            bb_range = bb_5m['upper'] - bb_5m['lower']
            if bb_range > 0:
                bb_position = ((current_price - bb_5m['lower']) / bb_range) * 100
            else:
                bb_position = 50  # Neutro se bandas colapsadas
                
            logger.debug(f"Setup 5m: Preço na posição {bb_position:.1f}% das Bollinger Bands")
            
            # ========== 4. TRIGGER (1m) - MAIS CRÍTICO ==========
            klines_1m = binance_service.get_klines(symbol, '1m', 100)
            closes_1m = [float(k[4]) for k in klines_1m]
            volumes_1m = [float(k[5]) for k in klines_1m]
            
            # Análise de padrões de velas
            candle_patterns = BinaryOptionsAnalysis.detect_candle_patterns(klines_1m)
            
            # Análise de volume (spike = confirmação)
            avg_volume = sum(volumes_1m[-20:]) / 20
            current_volume = volumes_1m[-1]
            volume_spike = current_volume > (avg_volume * 1.5)
            volume_ratio = current_volume / avg_volume if avg_volume > 0 else 1
            
            # Micro-tendência (últimas 10 velas de 1m)
            micro_trend_up = closes_1m[-1] > closes_1m[-10]
            
            # Volatilidade recente (1m)
            volatility_1m = max(closes_1m[-10:]) - min(closes_1m[-10:])
            volatility_percent = (volatility_1m / current_price) * 100
            
            logger.debug(f"Trigger 1m: Padrões={candle_patterns}, Volume={volume_ratio:.2f}x, Volatilidade={volatility_percent:.2f}%")
            
            # ========== 5. GERAÇÃO DE SINAL COM CONFLUÊNCIAS ==========
            confluences = []
            confidence = 50
            signal = 'NEUTRAL'
            analyses = []
            
            # Confluência 1: Tendência principal + RSI extremo (SE HABILITADO)
            # PESO: Alto (+30) - RSI em extremo é muito forte
            if rsi_enabled:
                if main_trend == 'UPTREND' and rsi_15m < rsi_oversold:
                    confluences.append('Tendência de alta + RSI sobrevenda (15m)')
                    confidence += 30  # ✅ AUMENTADO DE 20 PARA 30
                    signal = 'Comprar'
                    analyses.append({
                        'name': 'Tendência + RSI',
                        'description': f'🚀 **Alta Confirmada**: Tendência de alta (1h) + RSI em {rsi_15m:.1f} (sobrevenda). Oportunidade para Compra.',
                        'status': 'confirmed'
                    })
                elif main_trend == 'DOWNTREND' and rsi_15m > rsi_overbought:
                    confluences.append('Tendência de baixa + RSI sobrecompra (15m)')
                    confidence += 30  # ✅ AUMENTADO DE 20 PARA 30
                    signal = 'Venda'
                    analyses.append({
                        'name': 'Tendência + RSI',
                        'description': f'📉 **Baixa Confirmada**: Tendência de baixa (1h) + RSI em {rsi_15m:.1f} (sobrecompra). Oportunidade para Venda.',
                        'status': 'confirmed'
                    })
                else:
                    analyses.append({
                        'name': 'Tendência + RSI',
                        'description': f'⚖️ RSI em {rsi_15m:.1f} (zona neutra). Sem extremos de mercado.',
                        'status': 'neutral'
                    })
            else:
                analyses.append({
                    'name': 'RSI',
                    'description': 'RSI desabilitado nas configurações',
                    'status': 'neutral'
                })
            
            # Confluência 2: Preço nas bandas de Bollinger (5m) - REVERSÃO (SE HABILITADO)
            # PESO: Médio-Alto (+20) - Reversão em extremo de banda
            if bollinger_enabled:
                if bb_position < 15 and main_trend == 'UPTREND':
                    confluences.append('Preço na banda inferior + Tendência de alta')
                    confidence += 20  # ✅ AUMENTADO DE 15 PARA 20
                    if signal == 'NEUTRAL':
                        signal = 'Comprar'
                    analyses.append({
                        'name': 'Bollinger Bands',
                        'description': f'💎 **Zona de Sobrevenda**: Preço em {bb_position:.0f}% (próximo à banda inferior). Reversão altista provável.',
                        'status': 'confirmed'
                    })
                elif bb_position > 85 and main_trend == 'DOWNTREND':
                    confluences.append('Preço na banda superior + Tendência de baixa')
                    confidence += 20  # ✅ AUMENTADO DE 15 PARA 20
                    if signal == 'NEUTRAL':
                        signal = 'Venda'
                    analyses.append({
                        'name': 'Bollinger Bands',
                        'description': f'🔥 **Zona de Sobrecompra**: Preço em {bb_position:.0f}% (próximo à banda superior). Reversão baixista provável.',
                        'status': 'confirmed'
                    })
                else:
                    analyses.append({
                        'name': 'Bollinger Bands',
                        'description': f'📊 Preço em {bb_position:.0f}% (zona neutra). Aguarde extremos (<15% ou >85%).',
                        'status': 'neutral'
                    })
            else:
                analyses.append({
                    'name': 'Bollinger Bands',
                    'description': 'Bollinger Bands desabilitadas nas configurações',
                    'status': 'neutral'
                })
            
            # Confluência 3: Padrões de velas (1m) - CRÍTICO
            # PESO: Muito Alto (+30) - Price action em 1m é crucial
            if 'bullish_engulfing' in candle_patterns and (signal == 'Comprar' or signal == 'NEUTRAL'):
                confluences.append('Padrão Bullish Engulfing detectado (1m)')
                confidence += 30  # ✅ AUMENTADO DE 25 PARA 30
                signal = 'Comprar'
                analyses.append({
                    'name': 'Price Action',
                    'description': '🟢 **Bullish Engulfing**: Padrão de reversão altista. Compradores dominando.',
                    'status': 'confirmed'
                })
            elif 'bearish_engulfing' in candle_patterns and (signal == 'Venda' or signal == 'NEUTRAL'):
                confluences.append('Padrão Bearish Engulfing detectado (1m)')
                confidence += 30  # ✅ AUMENTADO DE 25 PARA 30
                signal = 'Venda'
                analyses.append({
                    'name': 'Price Action',
                    'description': '🔴 **Bearish Engulfing**: Padrão de reversão baixista. Vendedores dominando.',
                    'status': 'confirmed'
                })
            elif 'pin_bar_bullish' in candle_patterns and (signal == 'Comprar' or signal == 'NEUTRAL'):
                confluences.append('Pin Bar altista (rejeição de baixa)')
                confidence += 30  # ✅ AUMENTADO DE 20 PARA 30
                signal = 'Comprar'
                analyses.append({
                    'name': 'Price Action',
                    'description': '📌 **Pin Bar Altista**: Rejeição de mínimas. Força compradora.',
                    'status': 'confirmed'
                })
            elif 'pin_bar_bearish' in candle_patterns and (signal == 'Venda' or signal == 'NEUTRAL'):
                confluences.append('Pin Bar baixista (rejeição de alta)')
                confidence += 30  # ✅ AUMENTADO DE 20 PARA 30
                signal = 'Venda'
                analyses.append({
                    'name': 'Price Action',
                    'description': '📌 **Pin Bar Baixista**: Rejeição de máximas. Força vendedora.',
                    'status': 'confirmed'
                })
            else:
                patterns_text = ", ".join(candle_patterns) if candle_patterns else "Nenhum padrão forte"
                analyses.append({
                    'name': 'Price Action',
                    'description': f'🕯️ Padrões: {patterns_text}. Aguarde formação mais clara.',
                    'status': 'neutral'
                })
            
            # Confluência 4: Volume spike (confirma movimento) (SE HABILITADO)
            # PESO: Alto (+25) - Volume alto confirma movimento real
            if volume_enabled:
                if volume_spike and signal != 'NEUTRAL':
                    confluences.append(f'Spike de volume ({volume_ratio:.1f}x média)')
                    confidence += 25  # ✅ AUMENTADO DE 10 PARA 25
                    analyses.append({
                        'name': 'Volume',
                        'description': f'⚡ **Volume Elevado**: {volume_ratio:.1f}x acima da média. Movimento confirmado.',
                        'status': 'confirmed'
                    })
                else:
                    analyses.append({
                        'name': 'Volume',
                        'description': f'📈 Volume em {volume_ratio:.1f}x (normal). Sem confirmação forte.',
                        'status': 'neutral'
                    })
            else:
                analyses.append({
                    'name': 'Volume',
                    'description': 'Análise de volume desabilitada nas configurações',
                    'status': 'neutral'
                })
            
            # Confluência 5: Micro-tendência alinhada (1m)
            # PESO: Médio (+15) - Confirma direção
            if micro_trend_up and signal == 'Comprar':
                confluences.append('Micro-tendência alinhada (alta)')
                confidence += 15  # ✅ AUMENTADO DE 10 PARA 15
                analyses.append({
                    'name': 'Micro-tendência',
                    'description': '📈 **Momentum Alinhado**: Últimas 10 velas em alta. Reforça Compra.',
                    'status': 'confirmed'
                })
            elif not micro_trend_up and signal == 'Venda':
                confluences.append('Micro-tendência alinhada (baixa)')
                confidence += 15  # ✅ AUMENTADO DE 10 PARA 15
                analyses.append({
                    'name': 'Micro-tendência',
                    'description': '📉 **Momentum Alinhado**: Últimas 10 velas em baixa. Reforça Venda.',
                    'status': 'confirmed'
                })
            else:
                analyses.append({
                    'name': 'Micro-tendência',
                    'description': '↔️ Momentum não alinhado. Possível reversão.',
                    'status': 'neutral'
                })
            
            # Confluência 6: MACD confirma momentum (SE HABILITADO)
            # PESO: Médio (+15) - Confirma momentum
            if macd_enabled:
                if macd_15m['histogram'] > 0 and signal == 'Comprar':
                    confluences.append('MACD positivo (momentum altista)')
                    confidence += 15  # ✅ AUMENTADO DE 10 PARA 15
                elif macd_15m['histogram'] < 0 and signal == 'Venda':
                    confluences.append('MACD negativo (momentum baixista)')
                    confidence += 15  # ✅ AUMENTADO DE 10 PARA 15
            
            # ========== 6. VALIDAÇÃO FINAL ==========
            # Exigências para sinal válido:
            # - Mínimo de confluências configurado pelo perfil do investidor
            # - Confiança mínima baseada no perfil (conservador: 85%, moderado: 75%, arrojado: 65%)
            # - Volatilidade adequada (não muito baixa, não muito alta)
            
            # min_confidence vem como parâmetro (baseado no perfil do investidor)
            max_volatility = 2.5  # 2.5% de volatilidade máxima
            
            has_signal = (
                len(confluences) >= min_confluences and 
                confidence >= min_confidence and
                volatility_percent < max_volatility
            )
            
            # Calcular timing de entrada
            entry_timing = BinaryOptionsAnalysis.calculate_entry_timing(klines_1m)
            now = datetime.now(BRAZIL_TZ)
            recommended_dt = next_minute_at_zero_seconds(now)
            # Anexar horário recomendado explícito (próximo minuto em :00)
            entry_timing = {
                **entry_timing,
                'recommended_time': recommended_dt.isoformat(),
                'recommended_time_epoch_ms': int(recommended_dt.timestamp() * 1000),
            }
            
            # Resultado final
            result = {
                'has_signal': has_signal,
                'signal_type': signal if has_signal else 'NEUTRAL',
                'confidence': min(confidence, 95),
                'confluences': confluences,
                'confluences_count': len(confluences),
                'analyses': analyses,
                'timeframe_analysis': {
                    'main_trend_1h': main_trend,
                    'trend_strength': round(trend_strength, 2),
                    'momentum_15m': momentum,
                    'rsi_15m': round(rsi_15m, 1),
                    'macd_histogram_15m': round(macd_15m['histogram'], 4),
                    'bb_position_5m': round(bb_position, 1),
                    'volume_spike_1m': volume_spike,
                    'volume_ratio_1m': round(volume_ratio, 2),
                    'micro_trend_up_1m': micro_trend_up,
                    'volatility_1m': round(volatility_percent, 2)
                },
                'candle_patterns': candle_patterns,
                'entry_timing': entry_timing,
                'current_price': current_price,
                'timestamp': now.isoformat(),
                # Campo direto para facilitar consumo no frontend
                'recommended_entry_time': recommended_dt.isoformat(),
                'recommended_entry_time_epoch_ms': int(recommended_dt.timestamp() * 1000),
            }
            
            logger.info(f"Análise concluída - Sinal: {result['signal_type']}, Confluências: {len(confluences)}, Confiança: {confidence}%")
            
            return result
            
        except Exception as e:
            logger.error(f"Erro na análise multi-timeframe: {e}")
            raise
    
    @staticmethod
    def detect_candle_patterns(klines: List) -> List[str]:
        """
        Detecta padrões de velas relevantes para 1min
        
        Padrões implementados:
        - Bullish Engulfing (reversão altista)
        - Bearish Engulfing (reversão baixista)
        - Pin Bar Bullish (rejeição de baixa)
        - Pin Bar Bearish (rejeição de alta)
        - Doji (indecisão)
        """
        patterns = []
        
        if len(klines) < 3:
            return patterns
        
        # Última e penúltima velas
        last = klines[-1]
        prev = klines[-2]
        
        open_last = float(last[1])
        close_last = float(last[4])
        high_last = float(last[2])
        low_last = float(last[3])
        
        open_prev = float(prev[1])
        close_prev = float(prev[4])
        
        body_last = abs(close_last - open_last)
        body_prev = abs(close_prev - open_prev)
        candle_range = high_last - low_last
        
        # Bullish Engulfing
        if (close_prev < open_prev and  # Vela anterior vermelha
            close_last > open_last and   # Vela atual verde
            close_last > open_prev and   # Engole a anterior
            open_last < close_prev and
            body_last > body_prev * 1.2): # Corpo 20% maior
            patterns.append('bullish_engulfing')
        
        # Bearish Engulfing
        if (close_prev > open_prev and  # Vela anterior verde
            close_last < open_last and   # Vela atual vermelha
            close_last < open_prev and   # Engole a anterior
            open_last > close_prev and
            body_last > body_prev * 1.2): # Corpo 20% maior
            patterns.append('bearish_engulfing')
        
        # Doji (indecisão) - corpo muito pequeno
        if candle_range > 0 and body_last / candle_range < 0.1:
            patterns.append('doji')
        
        # Pin Bar (rejeição)
        upper_wick = high_last - max(open_last, close_last)
        lower_wick = min(open_last, close_last) - low_last
        
        # Pin Bar Bullish - pavio inferior longo (compra rejeitada)
        if body_last > 0 and lower_wick > (body_last * 2) and lower_wick > upper_wick:
            patterns.append('pin_bar_bullish')
        
        # Pin Bar Bearish - pavio superior longo (venda rejeitada)
        if body_last > 0 and upper_wick > (body_last * 2) and upper_wick > lower_wick:
            patterns.append('pin_bar_bearish')
        
        return patterns
    
    @staticmethod
    def calculate_entry_timing(klines_1m: List) -> Dict:
        """
        Calcula o melhor momento para entrada dentro da vela de 1min
        
        Estratégia:
        - SEMPRE aguardar a próxima vela para entrada
        - Garante melhor controle do tempo de expiração
        - Evita entradas tardias na vela atual
        """
        if len(klines_1m) < 2:
            return {
                'timing': 'next_candle',
                'wait_seconds': 60,
                'reason': '⏳ AGUARDE PRÓXIMA VELA',
                'explanation': 'Entre no início da próxima vela para melhor timing.'
            }
        
        # Analisar progresso da vela atual
        last_candle = klines_1m[-1]
        open_time = last_candle[0]
        current_time = int(datetime.now(timezone(timedelta(hours=-3))).timestamp() * 1000)
        
        elapsed = current_time - open_time
        seconds_in_candle = elapsed / 1000
        
        # SEMPRE aguardar a próxima vela
        wait_time = int(60 - seconds_in_candle)
        
        return {
            'timing': 'next_candle',
            'wait_seconds': wait_time if wait_time > 0 else 60,
            'reason': f'⏳ AGUARDE PRÓXIMA VELA ({wait_time}s)',
            'explanation': f'Vela atual em {int(seconds_in_candle)}s. Entre no início da próxima vela para timing perfeito e melhor controle de expiração.'
        }
