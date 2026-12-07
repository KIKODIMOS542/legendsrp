BALKAN LEGENDS — NETLIFY

1. Git deploy: upload cijelog sadrzaja ZIP-a u Git repo i povezi ga sa Netlify.
2. Netlify automatski koristi netlify.toml (publish=netlify-site, functions=netlify/functions).
3. Environment variable:
   FIVEM_API_BASE=http://TVOJ_JAVNI_IP:PORT/bl_website/api/
4. U bl_website/config.lua postavi:
   Config.AllowedOrigin = 'https://TVOJ-NAZIV.netlify.app'
5. Restartuj bl_website.
6. Test:
   https://TVOJ-NAZIV.netlify.app/.netlify/functions/api/status

Detaljno: NETLIFY_DEPLOY.md
Rucni drag-and-drop samo netlify-site foldera ne objavljuje Function; koristi Git deploy ili Netlify CLI.
