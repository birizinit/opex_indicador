from supabase import create_client, Client
import os

_supabase_client = None

def get_supabase() -> Client:
    """Get Supabase client singleton with SERVICE_ROLE_KEY for backend operations"""
    global _supabase_client
    
    if _supabase_client is None:
        supabase_url = os.environ.get('SUPABASE_URL')
        # Use SERVICE_ROLE_KEY for backend - has full permissions to bypass RLS
        supabase_key = os.environ.get('SUPABASE_SERVICE_ROLE_KEY')
        
        if not supabase_url or not supabase_key:
            raise ValueError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in environment variables")
        
        _supabase_client = create_client(supabase_url, supabase_key)
    
    return _supabase_client
