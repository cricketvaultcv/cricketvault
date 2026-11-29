---
noteId: "4d37e690ec1a11f1a1c1db3d3b00a3c1"
tags: []

---

# CricketVault

CricketVault is a full-stack cricket coaching platform for plans, video reviews, mentorship, e-books, payments, and player development.

**Production:** https://cricketvault.in  
**Health endpoint:** https://cricketvault.in/api/v1/health

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express, TypeScript, Mongoose |
| Database | MongoDB |
| Payments | Razorpay |
| Email | Brevo |
| Media | Cloudinary |
| Hosting | Hostinger VPS, Nginx, PM2, Let's Encrypt |
| Delivery | GitHub Actions |

## Main features

- Required email OTP signup and checkout verification; phone is optional.
- Razorpay payment verification, webhooks, refunds, plans, coupons, and resource payments.
- Coach management, assignments, capacity control, video reviews, and action plans.
- Cloudinary-backed coach/player photos, coach galleries, e-book PDFs, cover images, and previews.
- Referral review credits and video-review allowance enforcement.
- Community invite for verified `Monthly Mentorship` purchasers only.
- Brevo transactional emails and application monitoring alerts.

## Repository structure

- `client/` — React/Vite frontend
- `server/` — Express API and Mongoose models
- `deploy/` — VPS bootstrap and Nginx configuration
- `.github/workflows/` — GitHub Actions deployment
- `ecosystem.config.cjs` — PM2 API process configuration

## Local development

Requirements: Node.js 22+, npm, and MongoDB configured as a replica set or Atlas cluster.

```powershell
npm install
Copy-Item server\.env.example server\.env
npm run dev
```

Open `http://localhost:5173`. The API runs on `http://localhost:4000`.

```bash
npm test
npm run build
```

## Production architecture

```text
Browser → HTTPS Nginx → React build (client/dist)
                       → /api/* → PM2 API (127.0.0.1:4000)
                                         ├─ MongoDB
                                         ├─ Razorpay
                                         ├─ Brevo
                                         └─ Cloudinary
```

Nginx is public. The Node API is private to the VPS.

## First-time Hostinger VPS setup

### 1. DNS

Create these DNS records:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | Your VPS public IPv4 address |
| CNAME | `www` | `cricketvault.in` |

Verify after propagation:

```bash
nslookup cricketvault.in
nslookup www.cricketvault.in
```

### 2. Prepare the server

Run once as `root`:

```bash
sudo bash deploy/setup-vps.sh cricketvault.in deploy
```

Clone the application as `deploy`:

```bash
ssh deploy@YOUR_VPS_IP
git clone git@github.com:cricketvaultcv/cricketvault.git /var/www/cricketvault
cd /var/www/cricketvault
npm ci
```

Do not use `sudo npm`, `sudo git`, or `sudo pm2` inside `/var/www/cricketvault`.

If root ownership previously caused `EACCES` errors:

```bash
sudo chown -R deploy:deploy /var/www/cricketvault
```

### 3. Configure server environment

```bash
cd /var/www/cricketvault
cp server/.env.production.example server/.env
nano server/.env
chmod 600 server/.env
```

Important configuration:

```env
NODE_ENV=production
API_PORT=4000
MONGODB_URI=mongodb+srv://...
JWT_SECRET=long-unique-secret
OTP_HASH_SECRET=another-long-unique-secret
CLIENT_URL=https://cricketvault.in

BREVO_API_KEY=...
EMAIL_FROM="CricketVault <no-reply@cricketvault.in>"
EMAIL_LOGO_URL=https://cricketvault.in/cricketvault-logo.png

# Use this value OR all three separate Cloudinary values.
CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME
# CLOUDINARY_CLOUD_NAME=
# CLOUDINARY_API_KEY=
# CLOUDINARY_API_SECRET=

COMMUNITY_INVITE_URL=https://chat.whatsapp.com/your-invite
COMMUNITY_MENTORSHIP_PLAN_NAME="Monthly Mentorship"

RAZORPAY_MODE=test
RAZORPAY_ALLOW_TEST_MODE_IN_PRODUCTION=true
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...

MONITORING_ALERT_EMAIL=owner@example.com
MONITORING_ALERT_COOLDOWN_MS=900000
```

Never commit `server/.env`.

### 4. Nginx and SSL

Replace `yourdomain.in` with `cricketvault.in` in `deploy/nginx/cricketvault.conf`, then run as `root`:

```bash
sudo cp deploy/nginx/cricketvault.conf /etc/nginx/sites-available/cricketvault
sudo ln -sf /etc/nginx/sites-available/cricketvault /etc/nginx/sites-enabled/cricketvault
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d cricketvault.in -d www.cricketvault.in --redirect --agree-tos -m YOUR_EMAIL
sudo certbot renew --dry-run
```

### 5. Build and start

Run as `deploy`:

```bash
cd /var/www/cricketvault
npm ci
npm run build
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save
curl http://127.0.0.1:4000/api/v1/health
```

Expected output:

```json
{"ok":true,"mode":"production","database":"connected"}
```

Enable PM2 after reboot:

```bash
sudo env PATH="$PATH" pm2 startup systemd -u deploy --hp /home/deploy
```

## GitHub Actions CI/CD

Every push to `main` triggers the production deployment workflow. It tests, builds, SSHs to the VPS, pulls `main`, installs dependencies, rebuilds, reloads PM2, and checks API health.

Set these repository secrets:

| Secret | Value |
| --- | --- |
| `VPS_HOST` | VPS public IP |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | Deployment private SSH key |
| `VPS_KNOWN_HOSTS` | Output from `ssh-keyscan -H YOUR_VPS_IP` |
| `VPS_DEPLOY_PATH` | `/var/www/cricketvault` |

Deploy normally:

```bash
git add .
git commit -m "Describe the change"
git push origin main
```

Watch GitHub → **Actions** → **Deploy to Hostinger VPS**.

## Provider setup

### Brevo

Brevo sends account/purchase OTPs, password resets, notifications, and optional monitoring alerts. Verify `cricketvault.in` or `no-reply@cricketvault.in` in Brevo, then set `BREVO_API_KEY` and `EMAIL_FROM` on the VPS.

### Razorpay

Webhook URL:

```text
https://cricketvault.in/api/v1/payments/webhook
```

Enable `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, and `refund.failed`. Set the same secret as `RAZORPAY_WEBHOOK_SECRET`.

### Cloudinary

Cloudinary stores all uploaded media; uploads are not saved to VPS disk. Set `CLOUDINARY_URL`, or all three of `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `server/.env`.

### Google sign-in

Add this authorized JavaScript origin:

```text
https://cricketvault.in
```

## Product rules

- Email OTP is required for signup and checkout; phone is optional.
- Access begins only after server-side Razorpay verification.
- Refunds require captured Razorpay payments and deduct ₹80 for each submitted video.
- Referral credits require player approval after the normal video allowance is exhausted.
- Community access appears only after verified `Monthly Mentorship` payment.
- E-books are available to admins, verified purchasers, and users accessing free resources.

## Operations and troubleshooting

Run as `deploy`:

```bash
pm2 status
pm2 logs cricketvault-api --lines 100 --nostream
curl http://127.0.0.1:4000/api/v1/health
```

Nginx commands, as `root`:

```bash
sudo nginx -t
sudo systemctl status nginx
```

### Cloudinary upload returns HTTP 503

Cloudinary is missing or incomplete in `server/.env`. Add `CLOUDINARY_URL` or all three individual values, then reload:

```bash
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save
```

### Deployment fails with `EACCES`

```bash
sudo chown -R deploy:deploy /var/www/cricketvault
```

Then rerun the failed GitHub Actions workflow.

## Security

- Never commit `.env` files, provider secrets, or SSH keys.
- Keep HTTPS, UFW, provider sender-domain verification, and MongoDB backups enabled.
- Use Razorpay Test Mode only for testing; use matching Live Mode keys for live payments.

## License

Private project. All rights reserved.
