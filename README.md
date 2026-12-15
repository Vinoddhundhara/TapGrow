# TapGrow

**Dynamic QR cards with automatically designed business landing pages.**

Generate QR cards in bulk → print them → visit a shop → assign any card to that business → publish.
Scanning the card opens the business's landing page. Edit the business any time — the printed card never changes.

## Features
- **QR Cards** — bulk generate (10 / 50 / 100 / 500 / custom), permanent IDs (`QR-00001`) and URLs (`/q/QR-00001`).
  Print-ready PDF (A4, A5, A3, Letter, custom; any card size; crop marks / cut lines; logo & branding) with preview,
  ZIP of SVG cards + PNG codes + CSV, single-card downloads, enable/disable.
- **Businesses** — register on site from your phone: details, pick a card, logo & photos, menu/services, links,
  live preview, **Save & Publish**. Edit, unpublish, move a card to another business, or release it.
- **Auto-designed landing pages** — 10 category themes (restaurant, café, salon, gym, retail, clinic, hotel,
  education, automotive, services), each with its own colours, fonts, hero and layout. Mobile-first, animated,
  respects reduced-motion.
- **Analytics** — daily/monthly scans, per card, per business, per device. History survives reassignment.

Card states: **Available → Assigned → Published**, or **Disabled**.

## Local development
```bash
npm install
npm run dev            # backend :5050 + frontend :5174
npm test               # backend tests (isolated temp data, decodes real QR images)
```
Admin login comes from `backend/.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`, see `.env.example`).

**Testing scans with your phone:** in development (no `PUBLIC_URL`), new cards encode this computer's
Wi-Fi address (e.g. `http://192.168.1.12:5174/q/QR-00001`), so a phone on the same Wi-Fi can open them.
If it doesn't load, allow incoming connections for Node in macOS **System Settings → Network → Firewall**.

> **macOS:** keep this project outside iCloud-synced folders (Desktop/Documents). With "Optimize Mac Storage",
> iCloud evicts source and `node_modules` files, which makes the dev servers restart, crash or hang.

## Deploy
Free hosting: **[RENDER.md](RENDER.md)** (Render + MongoDB Atlas). Own server (VPS): **[DEPLOY.md](DEPLOY.md)**. Set `PUBLIC_URL` to your real domain **before** generating cards you print.

## Tech
React + Vite + Tailwind + Framer Motion · Node.js + Express · JSON file storage · pdfkit · sharp · qrcode
