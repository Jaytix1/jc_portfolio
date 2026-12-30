"""Account security helpers: secret key, passwords, sessions, sign-in limits and uploads."""

import hashlib
import hmac
import os
import re
import secrets
from datetime import datetime, timedelta

MIN_PASSWORD_LENGTH = 10
MAX_PASSWORD_LENGTH = 128
USERNAME_PATTERN = re.compile(r'[A-Za-z0-9_-]{3,30}')
EMAIL_PATTERN = re.compile(r"[^\s@<>\"']+@[^\s@<>\"']+\.[^\s@<>\"'.]{2,}")
COMMON_PASSWORDS = {
    '1234567890', '0123456789', '12345678910', '123456789a', 'password12', 'password123',
    'password1234', 'password1!', 'passw0rd123', 'qwertyuiop', 'qwerty12345', 'qwerty1234',
    'iloveyou123', 'letmein123', 'welcome123', 'administrator', 'histacruise', 'histacruise1',
}
PLACEHOLDER_KEYS = {'dev-fallback-key', 'your_secret_key'}

# How many tries are allowed in each window, by what is being counted.
WINDOW = timedelta(minutes=15)
LIMITS = {'pair': 5, 'user': 20, 'ip': 50, 'confirm': 5, 'register': 10}


def load_secret_key(folder, hosted):
    """Return the key that signs sessions. A hosted app must be given its own."""
    key = os.environ.get('SECRET_KEY', '').strip()
    if key and key not in PLACEHOLDER_KEYS and len(key) >= 16:
        return key
    if hosted:
        raise RuntimeError('Set the SECRET_KEY environment variable to a random value of at '
                           'least 32 characters. Histacruise will not start without it.')
    # On your own computer, make a random key once and keep it out of Git.
    path = os.path.join(folder, 'secret_key')
    os.makedirs(folder, exist_ok=True)
    try:
        with open(path, 'x', encoding='ascii') as new_file:
            new_file.write(secrets.token_hex(32))
    except FileExistsError:
        pass
    with open(path, encoding='ascii') as saved:
        return saved.read().strip()


def keyed_hash(secret, text):
    return hmac.new(secret.encode(), text.encode(), hashlib.sha256).hexdigest()


def username_error(username):
    if not USERNAME_PATTERN.fullmatch(username):
        return 'Usernames need 3 to 30 letters, numbers, dashes or underscores.'
    return None


def email_error(email):
    if len(email) > 120 or not EMAIL_PATTERN.fullmatch(email):
        return 'Enter a valid email address.'
    return None


def password_error(password, username='', email=''):
    if len(password) < MIN_PASSWORD_LENGTH:
        return f'Passwords need at least {MIN_PASSWORD_LENGTH} characters.'
    if len(password) > MAX_PASSWORD_LENGTH:
        return f'Passwords can have up to {MAX_PASSWORD_LENGTH} characters.'
    lowered = password.lower()
    if lowered in COMMON_PASSWORDS or len(set(password)) < 4:
        return 'That password is too easy to guess. Choose another one.'
    for personal in (username.lower(), email.lower().split('@')[0]):
        if len(personal) >= 3 and personal in lowered:
            return "Your password can't contain your username or email."
    return None


def safe_next(target):
    """Return target only if it is a page on this site."""
    if not target or not target.startswith('/') or target.startswith('//'):
        return None
    if '\\' in target or any(ord(character) < 33 for character in target):
        return None
    return target


def image_type(data):
    """Identify a picture from its contents, because a file name can lie."""
    if data.startswith(b'\x89PNG\r\n\x1a\n'):
        return 'image/png'
    if data.startswith(b'\xff\xd8\xff'):
        return 'image/jpeg'
    if data[:6] in (b'GIF87a', b'GIF89a'):
        return 'image/gif'
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'image/webp'
    return None


class AttemptLimiter:
    """Counts tries in the database, so limits hold across workers and restarts."""

    def __init__(self, db, model, secret):
        self.db, self.model, self.secret = db, model, secret

    def _keys(self, counted):
        # Only keyed hashes are stored, never the names or addresses themselves.
        return {keyed_hash(self.secret, f'{kind}:{value}'): LIMITS[kind]
                for kind, value in counted.items()}

    def blocked(self, **counted):
        since = datetime.utcnow() - WINDOW
        return any(self.model.query.filter(self.model.key == key, self.model.created_at > since).count() >= limit
                   for key, limit in self._keys(counted).items())

    def add(self, **counted):
        self.model.query.filter(self.model.created_at < datetime.utcnow() - timedelta(days=1)).delete()
        self.db.session.add_all([self.model(key=key) for key in self._keys(counted)])
        self.db.session.commit()

    def clear(self, **counted):
        self.model.query.filter(self.model.key.in_(self._keys(counted))).delete()
        self.db.session.commit()
