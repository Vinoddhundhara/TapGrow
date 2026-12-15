# Deploy on Render (free) + MongoDB Atlas (free)

Cost: ₹0 for hosting. Only the domain is paid (≈ ₹500–900/year, UPI is fine).

| Piece | Service |
|---|---|
| App (dashboard + business pages) | Render free web service, Singapore |
| Data and photos | MongoDB Atlas free (M0), Singapore |
| Keep awake | UptimeRobot free, pings every 5 minutes |
| Domain | `tapscanqr.in` from any Indian registrar |

> **Important:** `PUBLIC_URL` is printed inside every QR card when the card is generated.
> Set it to your final domain **before** generating cards you will print.

## 1. MongoDB Atlas
1. Sign up at https://www.mongodb.com/cloud/atlas/register (Google sign-in works).
2. Create a cluster → **M0 Free** → provider **AWS**, region **Singapore (ap-southeast-1)** → name `Cluster0` → Create.
3. **Database user**: Security → Database Access → Add user → username `tapgrow`, *Autogenerate* a password → copy it → role *Read and write to any database*.
4. **Network access**: Security → Network Access → Add IP → **Allow access from anywhere** (`0.0.0.0/0`).
   Render's free plan has no fixed IP; the strong password protects the database.
5. **Connection string**: Database → Connect → Drivers → copy it and make it look like:
   `mongodb+srv://tapgrow:<PASSWORD>@cluster0.xxxxx.mongodb.net/tapgrow?retryWrites=true&w=majority`
   (put your password in, and add **`/tapgrow`** before the `?`).

## 2. Render
1. Sign up at https://render.com with **GitHub** and allow access to the `TapGrow` repository.
2. **New → Blueprint** → choose the `TapGrow` repo → branch **FINAL** (it reads `render.yaml`).
3. Fill in the values it asks for:
   - `PUBLIC_URL` → `https://tapscanqr.in` (or the `https://….onrender.com` address while testing — then delete those test cards)
   - `MONGODB_URI` → the string from step 1.5
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` → your sign-in (8+ characters)
4. **Apply**. The first build takes ~3–5 minutes. Open `https://<name>.onrender.com/login` and sign in.

## 3. Domain
1. Buy `tapscanqr.in` (Hostinger / GoDaddy / BigRock, pay with UPI).
2. Render → your service → Settings → **Custom Domains** → add `tapscanqr.in` and `www.tapscanqr.in`.
3. At the registrar's DNS, add the records Render shows (an `A` record for `@` and a `CNAME` for `www`).
4. Wait for Render to show **Verified** + certificate issued (minutes to a few hours).
5. Make sure `PUBLIC_URL` is `https://tapscanqr.in` (Environment tab → Save → it redeploys).

## 4. Keep it awake
Render's free plan sleeps after 15 minutes without visits (the next scan would wait ~1 minute).
1. Sign up at https://uptimerobot.com (free).
2. Add monitor → HTTP(s) → URL `https://tapscanqr.in/health` → every 5 minutes.

## 5. Go live
1. Sign in → Settings → change your password.
2. Generate cards → print → assign a business → publish.
3. Scan a card with your phone to check it opens the business page.

## Backups
Atlas → your cluster → **…** → *Download/Export* is not on the free tier; instead, once a month run on your Mac:
```bash
mongodump --uri "<your MONGODB_URI>" --out ~/TapGrow-backups/$(date +%F)
```
