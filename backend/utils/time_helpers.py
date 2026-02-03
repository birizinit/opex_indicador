"""
Utilitários de tempo/data para respostas da API.

Objetivo: padronizar horários recomendados de entrada (sempre no próximo minuto, em :00).
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Optional


BRAZIL_TZ = timezone(timedelta(hours=-3))


def next_minute_at_zero_seconds(dt: datetime) -> datetime:
    """
    Retorna o próximo minuto "cheio" (segundos=0, microssegundos=0).

    Ex:
    - 17:32:50 -> 17:33:00
    - 17:33:00 -> 17:34:00 (sempre próximo minuto)
    """
    if dt.tzinfo is None:
        raise ValueError("dt precisa ser timezone-aware")
    return dt.replace(second=0, microsecond=0) + timedelta(minutes=1)


def recommended_entry_time_iso(
    *,
    now: Optional[datetime] = None,
    tz= BRAZIL_TZ,
) -> str:
    """
    Retorna string ISO do horário recomendado para entrada: próximo minuto em :00.
    """
    current = now if now is not None else datetime.now(tz)
    if current.tzinfo is None:
        current = current.replace(tzinfo=tz)
    return next_minute_at_zero_seconds(current).isoformat()

