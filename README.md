# LMS Employee Training System

A full-stack Learning Management System (LMS) designed for corporate employee training, featuring role-based access control, course sequencing, and automated assessments.

## 🚀 Getting Started

### Prerequisites
- Node.js (LTS recommended)
- PostgreSQL (Local instance running)

### 1. Backend Setup
1. Navigate to `backend/`
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure `.env` (Rename `.env` if needed and update `DATABASE_URL` with your credentials)
4. Run migrations:
   ```bash
   npm run migrate
   ```
5. Seed demo data:
   ```bash
   npm run seed
   ```
6. Start the server:
   ```bash
   npm run dev
   ```

### 2. Frontend Setup
1. Navigate to `frontend/`
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```

## 👥 Demo Credentials
| Role | Email | Password |
| :--- | :--- | :--- |
| **HR (Admin)** | `hr@lms.com` | `Admin@123` |
| **SME** | `sme@lms.com` | `Admin@123` |
| **Trainer** | `trainer@lms.com` | `Admin@123` |
| **Learner** | `user@lms.com` | `Admin@123` |

## ✨ Key Features
- **Role-Based Dashboards**: Tailored interfaces for HR, SME, Trainer, and Learners.
- **Course Sequencing**: Enforce an order of learning; modules unlock as you pass.
- **Smart Enrollment**: Auto-enroll users into batches based on department/role criteria.
- **Automated Assessments**: Timed MCQ quizzes with auto-scoring and attempt tracking.
- **Trainer Validation**: Lead trainers review and provide feedback on submissions.
- **PDF Certification**: Automatically generate landscape certificates upon completion.
- **Email Notifications**: Automated alerts for enrollment, results, and inactivity reminders.
- **Rich UI**: Built with React, Tailwind CSS, and Lucide Icons for a premium experience.

## 🛠 Tech Stack
- **Frontend**: React, Vite, Tailwind CSS, Axios, Lucide, Recharts.
- **Backend**: Node.js, Express, PostgreSQL (pg), JWT, Multer.
- **Utilities**: Nodemailer (Email), PDFKit (Certificates), Node-Cron (Reminders).

## 📂 Project Structure
- `backend/src`: Controllers, Services, Middlewares, Routes, and Config.
- `frontend/src`: Components, Context, API hooks, and Role-specific Pages.
- `uploads/`: Local storage for course materials and generated certificates.
