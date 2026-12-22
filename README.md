# Pocket Ledger — Income & Expense Tracker

Mobile-first full-stack app built with:
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: MongoDB Atlas
- Authentication: JWT + bcrypt

## 1. Requirements
Install Node.js (LTS recommended) and create a MongoDB Atlas database.

## 2. Backend setup
```bash
cd backend
npm install
```
Copy `.env.example` to `.env` and update:
```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/pocket_ledger?retryWrites=true&w=majority
JWT_SECRET=replace_this_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
```
Start backend:
```bash
npm run dev
```

## 3. Frontend setup
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## Features
- Register and login; each account sees only its own records.
- Add income and expenses with category, date, note and amount.
- Daily, weekly, monthly and yearly summaries.
- Dashboard balance, income, expense and recent transactions.
- Filter transactions by period and type; search notes/categories.
- Edit and delete transactions.
- Responsive mobile-first layout.
- Data stored in MongoDB, not just browser storage.

## Notes
- Configure a strong unique JWT_SECRET before deployment.
- In MongoDB Atlas, allow your development IP in Network Access.
- For production, set CLIENT_URL to your deployed frontend origin and use HTTPS.
- This starter intentionally does not include payment/banking integrations.
