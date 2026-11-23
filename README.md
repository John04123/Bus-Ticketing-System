# PoruExpress

PoruExpress is a bus ticketing system that allows passengers to book seats, view trips, cancel bookings, and print tickets. Admins can manage buses, routes, trips, users, and bookings.

## Technologies Used
- **Frontend:** React, TypeScript, Vite, CSS
- **Backend:** NestJS, TypeORM, MySQL
- **Authentication:** JWT, bcrypt
- **API Testing:** Postman

## How to Run

**Requirements:** Node.js 22+ and MySQL 8.0.16+

**1. Install dependencies**
```bash
npm install
```

**2. Set up the database**
- Create a MySQL database named `poruexpress`.
- Copy `backend/.env.example` to `backend/.env`.
- Set your database credentials, `DB_DATABASE=poruexpress`, `JWT_SECRET` (at least 32 characters), and `DEMO_PASSWORD` (10–72 characters).

**3. Set up tables and demo data**
```bash
npm run db:migrate
npm run db:seed
```

**4. Start the backend**
```bash
npm run start:dev
```

**5. Start the frontend in another terminal**
```bash
npm run dev:frontend
```
 