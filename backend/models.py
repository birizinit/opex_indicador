import bcrypt
from werkzeug.security import generate_password_hash, check_password_hash

def hash_password(password):
    """Gera o hash da senha para armazenamento usando bcrypt."""
    if isinstance(password, str):
        password = password.encode('utf-8')
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password, salt).decode('utf-8')

def set_password_hash(password):
    """Gera o hash da senha para armazenamento (alias)."""
    return hash_password(password)

def check_password(password, password_hash):
    """Verifica se a senha corresponde ao hash armazenado (compatível com bcrypt E werkzeug)."""
    # Detectar tipo de hash
    if password_hash.startswith('$2b$') or password_hash.startswith('$2a$') or password_hash.startswith('$2y$'):
        # Hash bcrypt
        if isinstance(password, str):
            password = password.encode('utf-8')
        if isinstance(password_hash, str):
            password_hash = password_hash.encode('utf-8')
        return bcrypt.checkpw(password, password_hash)
    else:
        # Hash werkzeug (pbkdf2, scrypt, etc)
        return check_password_hash(password_hash, password)

