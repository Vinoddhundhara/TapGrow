# Deploying TapGrow (Ubuntu VPS + Nginx + PM2)

TapGrow is one Node.js process: it serves the API, the built React app and uploaded
images. Data is stored as JSON files on the server's disk.

## 1. Decide your domain first
Every printed QR card contains `PUBLIC_URL/q/<ID>`. **Pick the final domain before you
generate cards you will print** — a printed card can never be changed. A short domain
(e.g. `https://tg.yourbrand.in`) makes smaller, easier-to-scan QR codes.

## 2. Server setup (once)
```bash
sudo apt update && sudo apt install -y nginx git
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm install -g pm2
```

## 3. Get the code and build
```bash
sudo mkdir -p /var/www && sudo chown $USER /var/www
git clone <your-repo-url> /var/www/tapgrow && cd /var/www/tapgrow
npm ci
npm run build          # builds frontend/dist
npm test               # optional: runs the backend test suite
```

## 4. Configure
```bash
cp backend/.env.example backend/.env
nano backend/.env
```
Fill in `PUBLIC_URL`, `JWT_SECRET` (`openssl rand -hex 32`), `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
The server will refuse to start if any of these are missing.

## 5. Run
```bash
pm2 start ecosystem.config.js
pm2 save && pm2 startup     # restart automatically after reboot (run the command it prints)
curl http://127.0.0.1:5000/health    # → {"status":"ok"}
```

## 6. Nginx + HTTPS
```bash
sudo cp nginx.conf /etc/nginx/sites-available/tapgrow   # edit yourdomain.com first
sudo ln -s /etc/nginx/sites-available/tapgrow /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d yourdomain.com
```
Point your domain's DNS **A record** to the server IP before running certbot.

## 7. First login
Open `https://yourdomain.com/login`, sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`,
then **Settings → Change Password**.

## Updating
```bash
cd /var/www/tapgrow && git pull && npm ci && npm run build && pm2 restart tapgrow
```

## Backups (important)
All data lives in `backend/data/` (JSON) and `backend/uploads/` (images), or in
`DATA_DIR` / `UPLOAD_DIR` if you set them. Back both up daily, e.g.:
```bash
0 3 * * * tar czf /root/backups/tapgrow-$(date +\%F).tgz -C /var/www/tapgrow/backend data uploads
```

## Notes
- Run exactly **one** process (JSON storage). Do not use PM2 cluster mode.
- Comfortable for thousands of cards/businesses and hundreds of thousands of scans.
  Beyond that, move storage to a database.
