# Windows Server On-Prem Deployment (IIS + Windows Authentication)

This guide deploys:
- `frontend` (Vite build output) from IIS
- `backend` (Django API) behind IIS reverse proxy
- Windows SSO for internal users via `/api/v1/auth/windows-login`

## 1. Prerequisites

- Windows Server with domain access
- IIS + modules:
  - `Web Server`
  - `URL Rewrite`
  - `Application Request Routing (ARR)`
  - `Windows Authentication`
- Python runtime for backend host process
- PostgreSQL + Redis reachable from server

## 2. Build and Place Artifacts

1. Frontend:
   - Run `npm ci && npm run build` in `frontend`
   - Copy `frontend/dist` to IIS site root, for example:
     - `C:\inetpub\budget-calendar\frontend\dist`
2. Backend:
   - Deploy backend source to:
     - `C:\inetpub\budget-calendar\backend`
   - Create virtual environment and install:
     - `pip install -r backend\requirements\prod.txt`

## 3. Backend Environment

Create `backend\.env` from `backend\.env.example`.

Important production values:
- `DEBUG=false`
- `ALLOWED_HOSTS=<your-hostname>,<your-fqdn>`
- `CORS_ALLOWED_ORIGINS=https://<your-fqdn>`
- `CSRF_TRUSTED_ORIGINS=https://<your-fqdn>`
- `WINDOWS_AUTH_ENABLED=true`
- `WINDOWS_AUTH_EMAIL_DOMAIN=<your-ad-domain>`
- `WINDOWS_AUTH_USE_X_FORWARDED_FOR=false` (recommended unless required)
- `WINDOWS_AUTH_TRUSTED_PROXY_IPS=127.0.0.1,::1`
- `WINDOWS_AUTH_ALLOWED_CIDRS=<internal ranges>`
- `SECURE_HSTS_SECONDS=31536000`
- `SECURE_HSTS_INCLUDE_SUBDOMAINS=true`
- `SECURE_HSTS_PRELOAD=true`
- `LOG_TO_FILE=true`
- `LOG_FILE_PATH=C:\inetpub\budget-calendar\logs\backend.log`

Start backend with production settings:

```powershell
$env:DJANGO_SETTINGS_MODULE="config.settings.prod"
python manage.py migrate
python manage.py runserver 127.0.0.1:8010
```

Use NSSM/Windows Service Manager to run this as a service in production.

## 4. IIS Site Layout

Serve frontend at `/` and reverse-proxy API calls to Django.

Example URL Rewrite rules on IIS site:

```xml
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="API Proxy" stopProcessing="true">
          <match url="^api/(.*)" />
          <action type="Rewrite" url="http://127.0.0.1:8010/api/{R:1}" />
          <serverVariables>
            <set name="HTTP_X_FORWARDED_PROTO" value="https" />
            <set name="HTTP_X_WINDOWS_USER" value="{LOGON_USER}" />
          </serverVariables>
        </rule>

        <rule name="SPA Fallback" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
          </conditions>
          <action type="Rewrite" url="/" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

You can use the checked-in template directly:
- `deployment/iis/web.config`

## 5. Windows Authentication Setup

Enable Windows Authentication only where needed:
- Keep anonymous enabled for general app pages.
- Enable Windows Auth for the API path used by SSO (`/api/v1/auth/windows-login`) or entire API path if internal-only.

IIS should provide one of:
- `REMOTE_USER`/`LOGON_USER` (preferred)
- forwarded header `X-Windows-User` from trusted local proxy

Backend now only trusts forwarded `X-Windows-User` when request source IP is trusted (`WINDOWS_AUTH_TRUSTED_PROXY_IPS`).

## 6. Network and Access Hardening

- Do not expose Django directly to the network; bind to `127.0.0.1`.
- Restrict inbound firewall to IIS HTTPS only.
- Use valid TLS certificates in IIS.
- Keep secrets only in `.env` (never commit).

## 7. Verification Checklist

1. `GET /` loads frontend over HTTPS.
2. `GET /api/v1/common/health` (or equivalent health endpoint) works via IIS.
3. Standard email/password login works.
4. `Sign in with SSO` works from domain-joined machine.
5. Non-provisioned AD user is denied with `User is not provisioned`.
6. Direct access to backend port `8010` is blocked externally.

## 8. Common Troubleshooting

- SSO button returns "Windows identity header is missing":
  - Confirm IIS Windows Authentication is enabled.
  - Confirm rewrite rule sets `HTTP_X_WINDOWS_USER` or `REMOTE_USER` is available.
  - Confirm request appears from trusted proxy IP (`127.0.0.1` by default).
- SSO denied by IP:
  - Update `WINDOWS_AUTH_ALLOWED_CIDRS`.
- CSRF/CORS errors:
  - Ensure `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` include exact `https://` hostnames.
- No backend logs visible in service console:
  - Enable file logging (`LOG_TO_FILE=true`) and confirm `LOG_FILE_PATH` exists and is writable by the service account.
  - Restart backend service after env changes.
- Frontend logs not visible on server:
  - In production, frontend is static files; app logs are in browser DevTools console, and request traces are in IIS logs.
