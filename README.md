# 🎮 FSS Bug & Task Tracker

**Fallend Survival Stars Squad — Game Dev Pipeline**

A real-time bug & task management system built for a game development team.
Features role-based access (Admin / Lead / Art / Design / UI-UX / Back-end / Unity / Testing),
Google Sheets sync, audit logging, daily Firestore backups, and auto-picked build versioning.

---

## 🚀 Quick Start (Local Dev)

### Prerequisites
- [Node.js](https://nodejs.org/) v18+
- A Firebase project with Firestore enabled
- Google Cloud OAuth2 credentials (for Gmail login)

### 1. Clone & Install
```bash
git clone https://github.com/YOUR_ORG/fss-bug-tracker.git
cd fss-bug-tracker
npm install
```

### 2. Configure Environment
```bash
# Copy the environment template
cp .env.example .env
```
Fill in your values in `.env` — see comments inside the file for guidance.

### 3. Configure Firebase
Create `firebase-applet-config.json` in the project root using the template
in `.env.example` (scroll to the bottom section). Fill in values from your
Firebase Console → Project Settings → Web App.

> ⚠️ **Never commit `firebase-applet-config.json` or `.env` — they contain live API keys.**

### 4. Run
```bash
npm run dev
```
App will be available at **http://localhost:3000**

---

## 🏗️ Project Structure

```
fss-bug-tracker/
├── server.ts             # Express backend — API, Firestore, Google OAuth, backup scheduler
├── src/
│   ├── App.tsx           # Root React component & modal orchestration
│   ├── components/       # All UI components
│   │   ├── AdminDashboard.tsx
│   │   ├── TeamKanbanBoard.tsx
│   │   ├── SheetExplorerView.tsx
│   │   ├── NewBugModal.tsx        # Auto-picks active release build version
│   │   ├── BackupStatusModal.tsx  # Admin backup vault UI
│   │   ├── ReleaseVersionModal.tsx
│   │   └── ...
│   ├── services/api.ts   # Frontend API helpers
│   ├── types.ts          # Shared TypeScript types
│   └── constants.ts      # Team rosters, column mappings
├── .env.example          # Environment config template (safe to commit)
├── .gitignore
└── README.md
```

---

## 🔄 Git Workflow

We follow a **feature-branch workflow**:

```
main          ← stable, production-ready
  └── dev     ← integration branch (PRs merge here first)
        └── feature/your-feature-name   ← individual work
```

### Daily workflow
```bash
# Start new work
git checkout dev
git pull origin dev
git checkout -b feature/my-feature

# Make changes, then commit
git add .
git commit -m "feat: describe what you did"
git push origin feature/my-feature

# Open a Pull Request → dev
# Admin reviews & merges
```

### Commit message convention
```
feat:     New feature
fix:      Bug fix
refactor: Code restructure, no behaviour change
style:    UI/CSS only
chore:    Tooling, deps, config
docs:     Documentation update
```

---

## 🔐 Roles & Access

| Role | Access |
|---|---|
| **Admin** | Full access — all dashboards, user management, backup, release config |
| **Lead** | Full access — all team boards and admin dashboard |
| **Art / Design / UI-UX / Back-end / Unity** | Own team board + sheet visualizer |
| **Testing / QA / Tester** | Testing board + log bugs with auto-picked build version |

---

## 💾 Daily Backup System

Data is automatically snapshotted to Firestore `backups/` every midnight IST.
- **30-day retention** — old snapshots auto-deleted
- **Manual trigger** — Admin → "DB Backup" button in header
- **Audit trail** — every backup logged as `DAILY_BACKUP_CREATED`

---

## 📋 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + TypeScript + Vite |
| Backend | Node.js + Express |
| Database | Firebase Firestore |
| Auth | Google OAuth2 |
| Sheet Sync | Google Sheets API v4 |
| Styling | Vanilla CSS + Tailwind utility classes |
