import jwt
from jwt import PyJWKClient
from app.config import settings
_jwks_client=PyJWKClient(settings.jwks_url,cache_keys=True,lifespan=3600)
def decode_supabase_access_token(token: str) -> dict:
    signing_key=_jwks_client.get_signing_key_from_jwt(token)
    return jwt.decode(token,signing_key.key,algorithms=["ES256","RS256"],audience=settings.supabase_audience,issuer=settings.issuer,options={"require":["exp","iat","sub","iss","aud"]})
