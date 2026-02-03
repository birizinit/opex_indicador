"""
Serviço de integração com Binance API
Fornece dados de mercado e análise técnica
"""
import requests
from datetime import datetime, timedelta
from typing import Dict, List, Optional
import logging
import time
import os
from functools import lru_cache

logger = logging.getLogger(__name__)

class BinanceService:
    # Múltiplos endpoints para contornar bloqueios geográficos
    ENDPOINTS = [
        "https://api.binance.com/api/v3",
        "https://api1.binance.com/api/v3",
        "https://api2.binance.com/api/v3",
        "https://api3.binance.com/api/v3",
        "https://data-api.binance.vision/api/v3",  # Endpoint de dados históricos
    ]
    
    # APIs alternativas para fallback em caso de bloqueio geográfico
    CRYPTOCOMPARE_API = "https://min-api.cryptocompare.com/data"
    CRYPTOCOMPARE_API_KEY = os.getenv('CRYPTOCOMPARE_API_KEY', '')  # Opcional
    COINGECKO_API = "https://api.coingecko.com/api/v3"  # API gratuita sem limite agressivo
    
    MAX_RETRIES = 3
    RETRY_DELAY = 1  # segundos
    
    # ✅ Cache diferenciado por timeframe para consistência
    CACHE_TTL_PRICE = 5     # 5 segundos para preços (muda rápido)
    CACHE_TTL_1M = 10       # 10 segundos para dados de 1 minuto
    CACHE_TTL_5M = 30       # 30 segundos para dados de 5 minutos
    CACHE_TTL_15M = 60      # 1 minuto para dados de 15 minutos
    CACHE_TTL_1H = 300      # 5 minutos para dados de 1 hora
    CACHE_TTL_DEFAULT = 60  # 1 minuto padrão
    
    USE_FALLBACK = True  # Ativar fallback automático
    
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/json',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache'
        })
        self.current_endpoint_index = 0
        self._cache = {}  # Cache simples em memória
    
    def _get_next_endpoint(self) -> str:
        """Retorna o próximo endpoint da lista (rotação circular)"""
        endpoint = self.ENDPOINTS[self.current_endpoint_index]
        self.current_endpoint_index = (self.current_endpoint_index + 1) % len(self.ENDPOINTS)
        return endpoint
    
    def _get_from_cache(self, key: str, ttl: int = None) -> Optional[any]:
        """Recupera dados do cache se ainda válidos"""
        if key in self._cache:
            data, timestamp, cache_ttl = self._cache[key]
            ttl_to_use = ttl if ttl is not None else cache_ttl
            if (datetime.now() - timestamp).total_seconds() < ttl_to_use:
                logger.debug(f"Cache hit para {key} (TTL: {ttl_to_use}s)")
                return data
            else:
                # Cache expirado
                del self._cache[key]
                logger.debug(f"Cache expirado para {key}")
        return None
    
    def _save_to_cache(self, key: str, data: any, ttl: int = None):
        """Salva dados no cache com timestamp e TTL"""
        ttl_to_use = ttl if ttl is not None else self.CACHE_TTL_DEFAULT
        self._cache[key] = (data, datetime.now(), ttl_to_use)
        logger.debug(f"Dados salvos no cache: {key} (TTL: {ttl_to_use}s)")
    
    def _make_request_with_retry(self, path: str, params: dict, timeout: int = 10):
        """
        Faz requisição com retry exponencial backoff e rotação de endpoints
        Trata especificamente erro 451 (geo-restriction)
        """
        last_error = None
        endpoints_tried = []
        
        # Tentar todos os endpoints disponíveis
        for endpoint_attempt in range(len(self.ENDPOINTS)):
            base_url = self._get_next_endpoint()
            full_url = f"{base_url}{path}"
            endpoints_tried.append(base_url)
            
            logger.info(f"Tentando endpoint {endpoint_attempt + 1}/{len(self.ENDPOINTS)}: {base_url}")
            
            # Tentar múltiplas vezes no mesmo endpoint
            for retry_attempt in range(self.MAX_RETRIES):
                try:
                    response = self.session.get(full_url, params=params, timeout=timeout)
                    
                    # Erro 451 - Restrição geográfica - trocar de endpoint imediatamente
                    if response.status_code == 451:
                        logger.warning(f"⚠️ Erro 451 (restrição geográfica) em {base_url} - tentando próximo endpoint...")
                        last_error = "Erro 451: Restrição geográfica. A API da Binance está bloqueando requisições desta localização."
                        break  # Vai para o próximo endpoint
                    
                    # Erro 418 - Binance rate limit / ban temporário
                    if response.status_code == 418:
                        logger.warning(f"⚠️ Erro 418 (ban temporário) em {base_url} - tentando próximo endpoint...")
                        last_error = "Erro 418: Ban temporário por excesso de requisições"
                        break  # Vai para o próximo endpoint
                    
                    # Sucesso!
                    if response.status_code == 200:
                        logger.info(f"✅ Sucesso com endpoint: {base_url}")
                        return response.json()
                    
                    # Outros erros HTTP
                    logger.warning(f"⚠️ Erro HTTP {response.status_code} em {base_url}: {response.text[:200]}")
                    response.raise_for_status()
                    return response.json()
                    
                except requests.exceptions.Timeout:
                    last_error = f"Timeout ao conectar com {base_url}"
                    logger.warning(f"Tentativa {retry_attempt + 1}/{self.MAX_RETRIES}: {last_error}")
                    
                except requests.exceptions.ConnectionError:
                    last_error = f"Erro de conexão com {base_url}"
                    logger.warning(f"Tentativa {retry_attempt + 1}/{self.MAX_RETRIES}: {last_error}")
                    
                except requests.exceptions.RequestException as e:
                    last_error = str(e)
                    logger.warning(f"Tentativa {retry_attempt + 1}/{self.MAX_RETRIES}: {last_error}")
                
                # Se não for a última tentativa no mesmo endpoint, aguarda
                if retry_attempt < self.MAX_RETRIES - 1:
                    wait_time = self.RETRY_DELAY * (2 ** retry_attempt)
                    time.sleep(wait_time)
        
        # Se todas as tentativas falharam em todos os endpoints
        logger.error(f"❌ Todos os endpoints da Binance falharam. Endpoints tentados: {endpoints_tried}")
        logger.info(f"🔄 Sistema de fallback será ativado automaticamente para usar APIs alternativas (CoinGecko/CryptoCompare)")
        raise Exception(
            f"Não foi possível conectar à API da Binance após tentar {len(self.ENDPOINTS)} endpoints diferentes. "
            f"Último erro: {last_error}. "
            f"O sistema tentará automaticamente usar APIs alternativas."
        )
    
    def get_klines(self, symbol: str, interval: str = '1h', limit: int = 100) -> List[List]:
        """
        Obtém dados de candlestick (OHLCV)
        
        Intervalos disponíveis:
        1m, 3m, 5m, 15m, 30m, 1h, 2h, 4h, 6h, 8h, 12h, 1d, 3d, 1w, 1M
        """
        try:
            # Determinar TTL baseado no intervalo
            interval_ttl_map = {
                '1m': self.CACHE_TTL_1M,
                '3m': self.CACHE_TTL_1M,
                '5m': self.CACHE_TTL_5M,
                '15m': self.CACHE_TTL_15M,
                '30m': self.CACHE_TTL_15M,
                '1h': self.CACHE_TTL_1H,
                '2h': self.CACHE_TTL_1H,
                '4h': self.CACHE_TTL_1H,
            }
            ttl = interval_ttl_map.get(interval, self.CACHE_TTL_DEFAULT)
            
            # Verificar cache primeiro
            cache_key = f"klines_{symbol}_{interval}_{limit}"
            cached_data = self._get_from_cache(cache_key, ttl)
            if cached_data:
                return cached_data
            
            path = "/klines"
            params = {
                'symbol': symbol,
                'interval': interval,
                'limit': limit
            }
            
            logger.info(f"Buscando klines para {symbol} ({interval}, limit={limit})")
            klines = self._make_request_with_retry(path, params, timeout=10)
            
            # Salvar no cache com TTL apropriado
            self._save_to_cache(cache_key, klines, ttl)
            
            # Formato: [timestamp, open, high, low, close, volume, ...]
            return klines
            
        except Exception as e:
            logger.error(f"Erro ao buscar klines para {symbol}: {e}")
            
            # Tentar fallback se ativado
            if self.USE_FALLBACK:
                # Tentar CoinGecko primeiro (sem limite, mais confiável)
                logger.warning(f"Tentando fallback CoinGecko para {symbol}")
                try:
                    return self._get_klines_coingecko(symbol, interval, limit)
                except Exception as cg_error:
                    logger.error(f"Fallback CoinGecko falhou: {cg_error}")
                    
                    # Se CoinGecko falhar, tentar CryptoCompare
                    logger.warning(f"Tentando fallback CryptoCompare para {symbol}")
                    try:
                        return self._get_klines_cryptocompare(symbol, interval, limit)
                    except Exception as cc_error:
                        logger.error(f"Fallback CryptoCompare também falhou: {cc_error}")
            
            raise Exception(f"Erro na API Binance: {str(e)}")
    
    def get_current_price(self, symbol: str) -> float:
        """Obtém preço atual do ativo"""
        try:
            # Verificar cache primeiro (TTL curto para preços)
            cache_key = f"price_{symbol}"
            cached_data = self._get_from_cache(cache_key, self.CACHE_TTL_PRICE)
            if cached_data:
                return cached_data
            
            path = "/ticker/price"
            params = {'symbol': symbol}
            
            logger.info(f"Buscando preço atual para {symbol}")
            data = self._make_request_with_retry(path, params, timeout=5)
            price = float(data['price'])
            
            # Salvar no cache com TTL curto
            self._save_to_cache(cache_key, price, self.CACHE_TTL_PRICE)
            
            return price
            
        except Exception as e:
            logger.error(f"Erro ao buscar preço de {symbol}: {e}")
            
            # Tentar fallback se ativado
            if self.USE_FALLBACK:
                # Tentar CoinGecko primeiro (sem limite, mais confiável)
                logger.warning(f"Tentando fallback CoinGecko para preço de {symbol}")
                try:
                    return self._get_price_coingecko(symbol)
                except Exception as cg_error:
                    logger.error(f"Fallback CoinGecko falhou: {cg_error}")
                    
                    # Se CoinGecko falhar, tentar CryptoCompare
                    logger.warning(f"Tentando fallback CryptoCompare para preço de {symbol}")
                    try:
                        return self._get_price_cryptocompare(symbol)
                    except Exception as cc_error:
                        logger.error(f"Fallback CryptoCompare também falhou: {cc_error}")
            
            raise Exception(f"Erro na API Binance: {str(e)}")
    
    def get_24h_ticker(self, symbol: str) -> Dict:
        """Obtém estatísticas 24h do ativo"""
        try:
            # Verificar cache primeiro (TTL médio)
            cache_key = f"ticker_24h_{symbol}"
            cached_data = self._get_from_cache(cache_key, 60)  # 1 minuto
            if cached_data:
                return cached_data
            
            path = "/ticker/24hr"
            params = {'symbol': symbol}
            
            logger.info(f"Buscando ticker 24h para {symbol}")
            data = self._make_request_with_retry(path, params, timeout=5)
            
            # Salvar no cache
            self._save_to_cache(cache_key, data, 60)
            
            return data
            
        except Exception as e:
            logger.error(f"Erro ao buscar ticker 24h de {symbol}: {e}")
            raise Exception(f"Erro na API Binance: {str(e)}")
    
    def validate_symbol(self, symbol: str) -> bool:
        """Valida se o símbolo existe na Binance"""
        try:
            # Verificar cache primeiro (TTL longo - info não muda muito)
            cache_key = "exchange_info"
            cached_data = self._get_from_cache(cache_key, 3600)  # 1 hora
            
            if cached_data:
                symbols = [s['symbol'] for s in cached_data['symbols']]
                return symbol in symbols
            
            path = "/exchangeInfo"
            data = self._make_request_with_retry(path, {}, timeout=10)
            
            # Salvar no cache (válido por 1 hora)
            self._save_to_cache(cache_key, data, 3600)
            
            symbols = [s['symbol'] for s in data['symbols']]
            return symbol in symbols
            
        except Exception as e:
            logger.error(f"Erro ao validar símbolo {symbol}: {e}")
            return False
    
    def _get_price_coingecko(self, symbol: str) -> float:
        """
        Busca preço atual do CoinGecko como fallback
        CoinGecko é gratuito e sem limite de requisições agressivo
        """
        try:
            # Mapeamento de símbolos comuns
            symbol_map = {
                'BTC': 'bitcoin',
                'ETH': 'ethereum',
                'BNB': 'binancecoin',
                'ADA': 'cardano',
                'DOT': 'polkadot',
                'XRP': 'ripple',
                'SOL': 'solana',
                'DOGE': 'dogecoin',
                'MATIC': 'matic-network',
                'AVAX': 'avalanche-2',
                'LINK': 'chainlink',
                'UNI': 'uniswap',
                'LTC': 'litecoin',
                'ATOM': 'cosmos',
                'ETC': 'ethereum-classic',
                'XLM': 'stellar',
                'NEAR': 'near',
                'ALGO': 'algorand',
                'VET': 'vechain',
                'ICP': 'internet-computer',
                'SHIB': 'shiba-inu',
                'TRX': 'tron',
                'DAI': 'dai',
                'WBTC': 'wrapped-bitcoin',
                'APE': 'apecoin',
                'SAND': 'the-sandbox',
                'MANA': 'decentraland',
                'AXS': 'axie-infinity',
                'CRO': 'crypto-com-chain',
                'FTM': 'fantom',
                'AAVE': 'aave',
                'GRT': 'the-graph',
                'ENJ': 'enjincoin',
                'BAT': 'basic-attention-token',
                'ZEC': 'zcash',
                'COMP': 'compound-governance-token'
            }
            
            # Extrair moeda base (remove USDT, BUSD, etc)
            quote_currencies = ['USDT', 'BUSD', 'USD', 'USDC']
            base_symbol = symbol
            
            for quote in quote_currencies:
                if symbol.endswith(quote):
                    base_symbol = symbol[:-len(quote)]
                    break
            
            # Mapear para ID do CoinGecko
            coin_id = symbol_map.get(base_symbol, base_symbol.lower())
            
            # Endpoint do CoinGecko (preço simples)
            endpoint = f"{self.COINGECKO_API}/simple/price"
            params = {
                'ids': coin_id,
                'vs_currencies': 'usd'
            }
            
            logger.info(f"Buscando preço do CoinGecko: {coin_id}")
            
            # Fazer requisição
            response = requests.get(endpoint, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            # Verificar se retornou dados
            if coin_id not in data or 'usd' not in data[coin_id]:
                raise Exception(f"CoinGecko não retornou preço para {coin_id}")
            
            price = float(data[coin_id]['usd'])
            
            logger.info(f"✓ Preço obtido com sucesso do CoinGecko: {symbol} = ${price}")
            
            # Salvar no cache
            cache_key = f"price_{symbol}"
            self._save_to_cache(cache_key, price, self.CACHE_TTL_PRICE)
            
            return price
            
        except Exception as e:
            logger.error(f"Erro ao buscar preço do CoinGecko: {e}")
            raise Exception(f"Fallback CoinGecko falhou: {str(e)}")
    
    def _get_price_cryptocompare(self, symbol: str) -> float:
        """
        Busca preço atual do CryptoCompare como fallback
        """
        try:
            # Converter símbolo (BTCUSDT -> BTC, USD)
            quote_currencies = ['USDT', 'BUSD', 'USD', 'USDC']
            fsym = symbol
            tsym = 'USD'
            
            for quote in quote_currencies:
                if symbol.endswith(quote):
                    fsym = symbol[:-len(quote)]
                    tsym = 'USD'  # CryptoCompare usa USD como padrão
                    break
            
            # Endpoint do CryptoCompare
            endpoint = f"{self.CRYPTOCOMPARE_API}/price"
            params = {
                'fsym': fsym,
                'tsyms': tsym
            }
            
            if self.CRYPTOCOMPARE_API_KEY:
                params['api_key'] = self.CRYPTOCOMPARE_API_KEY
            
            logger.info(f"Buscando preço do CryptoCompare: {fsym}/{tsym}")
            
            # Fazer requisição
            response = requests.get(endpoint, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            # Verificar se retornou dados
            if tsym not in data:
                raise Exception(f"CryptoCompare não retornou preço para {fsym}/{tsym}")
            
            price = float(data[tsym])
            
            logger.info(f"✓ Preço obtido com sucesso do CryptoCompare: {symbol} = ${price}")
            
            # Salvar no cache
            cache_key = f"price_{symbol}"
            self._save_to_cache(cache_key, price, self.CACHE_TTL_PRICE)
            
            return price
            
        except Exception as e:
            logger.error(f"Erro ao buscar preço do CryptoCompare: {e}")
            raise Exception(f"Fallback CryptoCompare falhou: {str(e)}")
    
    def _get_klines_cryptocompare(self, symbol: str, interval: str, limit: int) -> List[List]:
        """
        Busca dados do CryptoCompare como fallback
        Converte formato para compatibilidade com Binance
        """
        try:
            # Converter símbolo (BTCUSDT -> BTC, USDT)
            # Assume que termina com USDT, BUSD, ou USD
            quote_currencies = ['USDT', 'BUSD', 'USD', 'USDC']
            fsym = symbol
            tsym = 'USD'
            
            for quote in quote_currencies:
                if symbol.endswith(quote):
                    fsym = symbol[:-len(quote)]
                    tsym = 'USD'  # CryptoCompare usa USD como padrão
                    break
            
            # Mapear intervalo Binance -> CryptoCompare
            interval_map = {
                '1m': ('minute', 1),
                '5m': ('minute', 5),
                '15m': ('minute', 15),
                '30m': ('minute', 30),
                '1h': ('hour', 1),
                '4h': ('hour', 4),
                '1d': ('day', 1)
            }
            
            if interval not in interval_map:
                raise Exception(f"Intervalo {interval} não suportado no fallback")
            
            agg_type, aggregate = interval_map[interval]
            
            # Montar URL
            endpoint = f"{self.CRYPTOCOMPARE_API}/v2/histo{agg_type}"
            params = {
                'fsym': fsym,
                'tsym': tsym,
                'limit': limit,
                'aggregate': aggregate
            }
            
            if self.CRYPTOCOMPARE_API_KEY:
                params['api_key'] = self.CRYPTOCOMPARE_API_KEY
            
            logger.info(f"Buscando dados do CryptoCompare: {fsym}/{tsym} ({interval})")
            
            # Fazer requisição
            response = requests.get(endpoint, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            if data.get('Response') != 'Success':
                raise Exception(f"CryptoCompare erro: {data.get('Message', 'Unknown error')}")
            
            # Converter formato para compatível com Binance
            # Binance: [timestamp, open, high, low, close, volume, ...]
            klines = []
            for item in data['Data']['Data']:
                klines.append([
                    item['time'] * 1000,  # timestamp em ms
                    str(item['open']),     # open
                    str(item['high']),     # high
                    str(item['low']),      # low
                    str(item['close']),    # close
                    str(item['volumeto']), # volume
                    0, 0, 0, 0, 0, 0       # campos extras (não usados)
                ])
            
            logger.info(f"✓ Dados obtidos com sucesso do CryptoCompare ({len(klines)} candles)")
            return klines
            
        except Exception as e:
            logger.error(f"Erro ao buscar dados do CryptoCompare: {e}")
            raise Exception(f"Fallback CryptoCompare falhou: {str(e)}")
    
    def _get_klines_coingecko(self, symbol: str, interval: str, limit: int) -> List[List]:
        """
        Busca dados do CoinGecko como fallback (GRATUITO, SEM LIMITE)
        Converte formato para compatibilidade com Binance
        """
        try:
            # Converter símbolo (BTCUSDT -> bitcoin)
            # Mapeamento de símbolos comuns
            symbol_map = {
                'BTC': 'bitcoin',
                'ETH': 'ethereum',
                'BNB': 'binancecoin',
                'ADA': 'cardano',
                'DOT': 'polkadot',
                'XRP': 'ripple',
                'SOL': 'solana',
                'DOGE': 'dogecoin',
                'MATIC': 'matic-network',
                'AVAX': 'avalanche-2',
                'LINK': 'chainlink',
                'UNI': 'uniswap',
                'LTC': 'litecoin',
                'ATOM': 'cosmos',
                'ETC': 'ethereum-classic',
                'XLM': 'stellar',
                'NEAR': 'near',
                'ALGO': 'algorand',
                'VET': 'vechain',
                'ICP': 'internet-computer',
                'SHIB': 'shiba-inu',
                'TRX': 'tron',
                'DAI': 'dai',
                'WBTC': 'wrapped-bitcoin',
                'APE': 'apecoin',
                'SAND': 'the-sandbox',
                'MANA': 'decentraland',
                'AXS': 'axie-infinity',
                'CRO': 'crypto-com-chain',
                'FTM': 'fantom',
                'AAVE': 'aave',
                'GRT': 'the-graph',
                'ENJ': 'enjincoin',
                'BAT': 'basic-attention-token',
                'ZEC': 'zcash',
                'COMP': 'compound-governance-token'
            }
            
            # Extrair moeda base (remove USDT, BUSD, etc)
            quote_currencies = ['USDT', 'BUSD', 'USD', 'USDC']
            base_symbol = symbol
            
            for quote in quote_currencies:
                if symbol.endswith(quote):
                    base_symbol = symbol[:-len(quote)]
                    break
            
            # Mapear para ID do CoinGecko
            coin_id = symbol_map.get(base_symbol, base_symbol.lower())
            
            # Mapear intervalo para dias (CoinGecko usa dias)
            # Para intervalos menores, usamos chart/range
            days_map = {
                '1m': 1,
                '5m': 1,
                '15m': 1,
                '30m': 1,
                '1h': 2,
                '4h': 7,
                '1d': 30
            }
            
            days = days_map.get(interval, 1)
            
            # Endpoint do CoinGecko (OHLC)
            endpoint = f"{self.COINGECKO_API}/coins/{coin_id}/ohlc"
            params = {
                'vs_currency': 'usd',
                'days': days
            }
            
            logger.info(f"Buscando dados do CoinGecko: {coin_id} ({days} dias)")
            
            # Fazer requisição
            response = requests.get(endpoint, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            # Verificar se retornou dados
            if not data or len(data) == 0:
                raise Exception(f"CoinGecko não retornou dados para {coin_id}")
            
            # Converter formato para compatível com Binance
            # CoinGecko OHLC: [timestamp, open, high, low, close]
            # Binance: [timestamp, open, high, low, close, volume, ...]
            klines = []
            
            # Pegar apenas os últimos 'limit' itens
            data_slice = data[-limit:] if len(data) > limit else data
            
            for item in data_slice:
                klines.append([
                    item[0],              # timestamp em ms
                    str(item[1]),         # open
                    str(item[2]),         # high
                    str(item[3]),         # low
                    str(item[4]),         # close
                    '0',                  # volume (CoinGecko OHLC não tem volume)
                    0, 0, 0, 0, 0, 0      # campos extras
                ])
            
            logger.info(f"✓ Dados obtidos com sucesso do CoinGecko ({len(klines)} candles)")
            return klines
            
        except Exception as e:
            logger.error(f"Erro ao buscar dados do CoinGecko: {e}")
            raise Exception(f"Fallback CoinGecko falhou: {str(e)}")

# Singleton
_binance_service = None

def get_binance_service() -> BinanceService:
    """Retorna instância singleton do serviço Binance"""
    global _binance_service
    if _binance_service is None:
        _binance_service = BinanceService()
    return _binance_service
