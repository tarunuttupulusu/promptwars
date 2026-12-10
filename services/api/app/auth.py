from urllib.parse import urlsplit
from uuid import UUID

import httpx
import jwt

from .store import DomainError, PERSONAS, demo_id


def unauthorized():
    return DomainError(401, "UNAUTHENTICATED", "Sign in with a verified account.")


def unavailable():
    return DomainError(503, "AUTH_UNAVAILABLE", "Sign-in verification is temporarily unavailable.")


def demo_actor(token):
    slug = token.removeprefix("demo-")
    if token == slug or slug not in PERSONAS:
        raise unauthorized()
    return demo_id(f"user/{slug}")


class SupabaseAuth:
    def __init__(self, url, issuer, secret, publishable_key, jwks_url=None):
        root = url.rstrip("/")
        parsed = urlsplit(root)
        if parsed.scheme != "https" or not parsed.hostname or parsed.path or parsed.username or parsed.query or parsed.fragment:
            raise RuntimeError("SUPABASE_URL must be the HTTPS origin of the Supabase project.")
        if not publishable_key:
            raise RuntimeError("SUPABASE_PUBLISHABLE_KEY is required for verified email checks.")
        if secret and len(secret.encode()) < 32:
            raise RuntimeError("SUPABASE_JWT_SECRET must be at least 32 bytes.")
        self.auth_url = f"{root}/auth/v1"
        self.issuer = issuer or self.auth_url
        self.secret = secret
        self.publishable_key = publishable_key
        self.jwks = jwt.PyJWKClient(jwks_url or f"{self.auth_url}/.well-known/jwks.json", timeout=4)

    def verify_with_profile(self, token):
        try:
            algorithm = jwt.get_unverified_header(token)["alg"]
            if algorithm == "HS256" and self.secret:
                key = self.secret
            elif algorithm in ("ES256", "RS256"):
                signing_key = self.jwks.get_signing_key_from_jwt(token)
                if signing_key.algorithm_name != algorithm:
                    raise unauthorized()
                key = signing_key.key
            else:
                raise unauthorized()
            claims = jwt.decode(token, key, algorithms=[algorithm], audience="authenticated", issuer=self.issuer,
                                options={"require": ["exp", "iat", "sub", "aud", "iss"]})
            actor = str(UUID(claims["sub"]))
            if claims.get("is_anonymous"):
                raise unauthorized()
        except jwt.exceptions.PyJWKClientConnectionError:
            raise unavailable() from None
        except (jwt.PyJWTError, KeyError, TypeError, ValueError):
            raise unauthorized() from None

        try:
            response = httpx.get(f"{self.auth_url}/user", headers={
                "apikey": self.publishable_key, "Authorization": f"Bearer {token}",
            }, timeout=4)
            if response.status_code >= 500 or response.status_code == 429:
                raise unavailable()
            if response.status_code != 200:
                raise unauthorized()
            user = response.json()
        except (httpx.HTTPError, ValueError):
            raise unavailable() from None
        if not isinstance(user, dict) or user.get("id") != actor or not user.get("email_confirmed_at"):
            raise unauthorized()
        meta = user.get("user_metadata") if isinstance(user.get("user_metadata"), dict) else {}
        email = user.get("email") if isinstance(user.get("email"), str) else ""
        raw_name = (
            meta.get("display_name")
            or meta.get("full_name")
            or meta.get("name")
            or (email.split("@", 1)[0] if "@" in email else "")
            or "Campus member"
        )
        display_name = str(raw_name).strip()[:80] or "Campus member"
        return actor, {"display_name": display_name, "email": email}

    def verify(self, token):
        actor, _ = self.verify_with_profile(token)
        return actor
