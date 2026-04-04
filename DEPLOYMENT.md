# 🚀 LMS Deployment Guide — Hostiger VPS (72.61.245.208:3000)

## Architecture Overview

```
Browser → http://72.61.245.208:3000
              │
              ▼
   Express Server (Port 3000)
        ├── /api/*          → Backend API (Node.js)
        ├── /uploads/*      → Uploaded files
        ├── /certificates/* → PDF certificates
        └── /*              → React Frontend (built into backend/public/)
```

Everything runs on **a single port (3000)**. No separate frontend server needed in production.

---

## Step 1 — Build the Frontend (Run on Your Local Machine)

Open a terminal in your project root and run:

```bash
cd frontend
npm install
npm run build
```

This will:
- Build the React app using `.env.production` (which points to `http://72.61.245.208:3000/api`)
- Output files into `backend/public/` (the Express server serves these automatically)

After build, verify `backend/public/index.html` exists.

---

## Step 2 — Push Code to GitHub

```bash
cd d:\LMS_Employee_Training
git add .
git commit -m "chore: configure for production deployment on port 3000"
git push origin main
```

> .env and .env.production are in .gitignore — you will upload them manually to the server in Step 5.

---

## Step 3 — SSH Into Your Hostiger Server

```bash
ssh root@72.61.245.208
```

Enter your server password when prompted.

---

## Step 4 — Install Required Software on Server (First Time Only)

### Install Node.js v18+
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v   # Should show v18.x.x
```

### Install PM2 (Process Manager)
```bash
sudo npm install -g pm2
```

### Install PostgreSQL (if not already installed)
```bash
sudo apt update
sudo apt install -y postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### Create the PostgreSQL Database
```bash
sudo -u postgres psql
```
Inside psql, run:
```sql
CREATE USER postgres WITH PASSWORD 'deeptech';
CREATE DATABASE "Rag_system_db" OWNER postgres;
\q
```

---

## Step 5 — Deploy the Application

### Clone the Project
```bash
mkdir -p /var/www/lms
cd /var/www/lms
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git .
```
Or if already cloned: `git pull origin main`

### Upload the .env Files Manually
From your **local machine** (new terminal window), run:

```bash
# Backend .env
scp d:\LMS_Employee_Training\backend\.env root@72.61.245.208:/var/www/lms/backend/.env

# Frontend .env.production
scp d:\LMS_Employee_Training\frontend\.env.production root@72.61.245.208:/var/www/lms/frontend/.env.production
```

### Install Backend Dependencies
```bash
cd /var/www/lms/backend
npm install --production
```

### Build Frontend on Server
```bash
cd /var/www/lms/frontend
npm install
npm run build
```
This creates `/var/www/lms/backend/public/` which Express serves automatically.

### Run Database Migrations
```bash
cd /var/www/lms/backend
npm run migrate
npm run seed
```

---

## Step 6 — Start with PM2

```bash
# Create log directory
sudo mkdir -p /var/log/lms
sudo chown $USER:$USER /var/log/lms

# Start the backend
cd /var/www/lms/backend
pm2 start ecosystem.config.js

# Save so it restarts on server reboot
pm2 save
pm2 startup
# Copy and run the command PM2 prints
```

### Verify:
```bash
pm2 status
pm2 logs lms-backend
```

---

## Step 7 — Open Port 3000 in Firewall

```bash
sudo ufw allow 3000/tcp
sudo ufw reload
sudo ufw status
```

---

## Step 8 — Test the Deployment

| URL | Expected |
|-----|----------|
| `http://72.61.245.208:3000` | LMS Login Page |
| `http://72.61.245.208:3000/api/auth/login` | API endpoint |
| `http://localhost:3000` | Same app locally |

---

## Updating the App (After Code Changes)

**Local machine:**
```bash
cd frontend && npm run build
cd ..
git add .
git commit -m "update: description"
git push origin main
```

**On server:**
```bash
cd /var/www/lms
git pull origin main
cd backend && npm install --production
pm2 restart lms-backend
```

---

## Google OAuth — Required Configuration

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. **APIs & Services → Credentials → Your OAuth Client ID**
3. Add to **Authorized JavaScript origins**: `http://72.61.245.208:3000`
4. Add to **Authorized redirect URIs**: `http://72.61.245.208:3000`
5. Click **Save**

---

## Quick Reference

| What | Command |
|------|---------|
| Start | `pm2 start ecosystem.config.js` |
| Stop | `pm2 stop lms-backend` |
| Restart | `pm2 restart lms-backend` |
| Logs | `pm2 logs lms-backend` |
| Status | `pm2 status` |
| Check port | `sudo lsof -i :3000` |
