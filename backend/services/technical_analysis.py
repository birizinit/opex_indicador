"""
Serviço de Análise Técnica
Implementa indicadores: RSI, MACD, EMA, Bollinger Bands, Fibonacci
"""
from typing import List, Dict, Tuple
import math

class TechnicalAnalysis:
    
    @staticmethod
    def calculate_rsi(prices: List[float], period: int = 14) -> float:
        """
        Calcula RSI (Relative Strength Index) usando método Wilder (Smoothed Moving Average)
        Retorna valor entre 0-100
        """
        if len(prices) < period + 1:
            return 50.0  # Valor neutro se não houver dados suficientes
        
        gains = []
        losses = []
        
        # Calcular mudanças de preço
        for i in range(1, len(prices)):
            change = prices[i] - prices[i-1]
            if change > 0:
                gains.append(change)
                losses.append(0)
            else:
                gains.append(0)
                losses.append(abs(change))
        
        if len(gains) < period:
            return 50.0
        
        # Primeira média (SMA)
        avg_gain = sum(gains[:period]) / period
        avg_loss = sum(losses[:period]) / period
        
        # Aplicar suavização de Wilder para os valores restantes
        for i in range(period, len(gains)):
            avg_gain = (avg_gain * (period - 1) + gains[i]) / period
            avg_loss = (avg_loss * (period - 1) + losses[i]) / period
        
        if avg_loss == 0:
            return 100.0
        
        rs = avg_gain / avg_loss
        rsi = 100 - (100 / (1 + rs))
        
        return round(rsi, 2)
    
    @staticmethod
    def calculate_ema(prices: List[float], period: int) -> float:
        """
        Calcula EMA (Exponential Moving Average)
        """
        if len(prices) < period:
            return sum(prices) / len(prices)
        
        multiplier = 2 / (period + 1)
        ema = sum(prices[:period]) / period
        
        for price in prices[period:]:
            ema = (price - ema) * multiplier + ema
        
        return round(ema, 8)
    
    @staticmethod
    def calculate_macd(prices: List[float], fast: int = 12, slow: int = 26, signal: int = 9) -> Dict:
        """
        Calcula MACD (Moving Average Convergence Divergence) CORRETAMENTE
        Retorna: {'macd', 'signal', 'histogram'}
        """
        if len(prices) < slow + signal:
            return {'macd': 0, 'signal': 0, 'histogram': 0}
        
        # Calcular EMA fast e slow para cada ponto
        macd_line_values = []
        
        for i in range(slow, len(prices) + 1):
            prices_slice = prices[:i]
            ema_fast = TechnicalAnalysis.calculate_ema(prices_slice, fast)
            ema_slow = TechnicalAnalysis.calculate_ema(prices_slice, slow)
            macd_line_values.append(ema_fast - ema_slow)
        
        # Signal line é a EMA do MACD line
        if len(macd_line_values) >= signal:
            signal_value = TechnicalAnalysis.calculate_ema(macd_line_values, signal)
        else:
            signal_value = macd_line_values[-1] if macd_line_values else 0
        
        macd = macd_line_values[-1] if macd_line_values else 0
        histogram = macd - signal_value
        
        return {
            'macd': round(macd, 8),
            'signal': round(signal_value, 8),
            'histogram': round(histogram, 8)
        }
    
    @staticmethod
    def calculate_bollinger_bands(prices: List[float], period: int = 20, std_dev: float = 2.0) -> Dict:
        """
        Calcula Bandas de Bollinger
        Retorna: {'upper', 'middle', 'lower'}
        """
        if len(prices) < period:
            avg = sum(prices) / len(prices)
            return {'upper': avg, 'middle': avg, 'lower': avg}
        
        recent_prices = prices[-period:]
        middle = sum(recent_prices) / period
        
        variance = sum((x - middle) ** 2 for x in recent_prices) / period
        std = math.sqrt(variance)
        
        upper = middle + (std * std_dev)
        lower = middle - (std * std_dev)
        
        return {
            'upper': round(upper, 8),
            'middle': round(middle, 8),
            'lower': round(lower, 8)
        }
    
    @staticmethod
    def calculate_fibonacci_levels(high: float, low: float) -> Dict:
        """
        Calcula níveis de Fibonacci
        Retorna níveis de retração: 0.236, 0.382, 0.5, 0.618, 0.786
        """
        diff = high - low
        
        return {
            'level_0': round(high, 8),
            'level_236': round(high - (diff * 0.236), 8),
            'level_382': round(high - (diff * 0.382), 8),
            'level_500': round(high - (diff * 0.5), 8),
            'level_618': round(high - (diff * 0.618), 8),
            'level_786': round(high - (diff * 0.786), 8),
            'level_100': round(low, 8)
        }
    
    @staticmethod
    def analyze_volume(volumes: List[float]) -> Dict:
        """
        Analisa volume
        Retorna volume médio e se o último volume está acima da média
        """
        if not volumes:
            return {'avg_volume': 0, 'last_volume': 0, 'above_average': False}
        
        avg_volume = sum(volumes) / len(volumes)
        last_volume = volumes[-1]
        
        return {
            'avg_volume': round(avg_volume, 2),
            'last_volume': round(last_volume, 2),
            'above_average': last_volume > avg_volume
        }
    
    @staticmethod
    def get_signal_from_indicators(indicators: Dict, confluence_settings: Dict) -> Tuple[str, int, float]:
        """
        Gera análise (CALL/PUT) baseado em confluências
        
        Retorna: (signal_type, confluences_met, confidence_score)
        """
        call_signals = 0
        put_signals = 0
        total_enabled = 0
        
        # RSI
        if confluence_settings.get('rsi_enabled'):
            total_enabled += 1
            rsi = indicators.get('rsi', 50)
            oversold = confluence_settings.get('rsi_oversold', 30)
            overbought = confluence_settings.get('rsi_overbought', 70)
            
            if rsi < oversold:
                call_signals += 1
            elif rsi > overbought:
                put_signals += 1
        
        # MACD
        if confluence_settings.get('macd_enabled'):
            total_enabled += 1
            macd_data = indicators.get('macd', {})
            histogram = macd_data.get('histogram', 0)
            
            if histogram > 0:
                call_signals += 1
            elif histogram < 0:
                put_signals += 1
        
        # EMA
        if confluence_settings.get('ema_enabled'):
            total_enabled += 1
            ema_fast = indicators.get('ema_fast', 0)
            ema_slow = indicators.get('ema_slow', 0)
            
            if ema_fast > ema_slow:
                call_signals += 1
            elif ema_fast < ema_slow:
                put_signals += 1
        
        # Bollinger
        if confluence_settings.get('bollinger_enabled'):
            total_enabled += 1
            price = indicators.get('current_price', 0)
            bollinger = indicators.get('bollinger', {})
            lower = bollinger.get('lower', 0)
            upper = bollinger.get('upper', 0)
            
            if price <= lower:
                call_signals += 1
            elif price >= upper:
                put_signals += 1
        
        # Fibonacci
        if confluence_settings.get('fibonacci_enabled'):
            total_enabled += 1
            price = indicators.get('current_price', 0)
            fib = indicators.get('fibonacci', {})
            
            # Se preço próximo de 618 ou 786, possível reversão
            level_618 = fib.get('level_618', 0)
            level_786 = fib.get('level_786', 0)
            
            if abs(price - level_618) / price < 0.005 or abs(price - level_786) / price < 0.005:
                call_signals += 1
        
        # Volume
        if confluence_settings.get('volume_enabled'):
            total_enabled += 1
            volume_data = indicators.get('volume', {})
            if volume_data.get('above_average'):
                # Volume alto confirma a análise predominante
                if call_signals > put_signals:
                    call_signals += 0.5
                elif put_signals > call_signals:
                    put_signals += 0.5
        
        # Determinar análise
        min_confluences = confluence_settings.get('min_confluences', 3)
        
        if call_signals >= min_confluences and call_signals > put_signals:
            confidence = min(95, (call_signals / total_enabled) * 100) if total_enabled > 0 else 50
            return ('CALL', int(call_signals), round(confidence, 2))
        
        elif put_signals >= min_confluences and put_signals > call_signals:
            confidence = min(95, (put_signals / total_enabled) * 100) if total_enabled > 0 else 50
            return ('PUT', int(put_signals), round(confidence, 2))
        
        else:
            return ('NEUTRAL', max(call_signals, put_signals), 50.0)
