# HR Dashboard — User Guide

This guide is for HR staff. It covers everything you can do on your dashboard: adding employees, running reports, and supporting learners who need extra help.

## Logging In

1. Go to the LMS login page.
2. Enter your **User ID** and **Password**, then click **Sign In**.
   - Don't know your User ID? It's a short number (like `12`) that was given to you when your account was created — not your email.
3. Prefer to sign in with your email instead? Click **"Sign in with email instead"** below the form. From there you can either:
   - Enter your work email and click **Send OTP** to get a one-time code by email, or
   - Click the **Google** button to sign in with your Google account.
4. If you're ever having trouble, use **Contact IT Support** at the bottom of the login page.

## 1. Dashboard Overview

When you log in, you land on your main **Dashboard**. From the sidebar you can always reach **Dashboard**, **Users**, **Reports**, and **Support Queue** (this last one shows a red number badge if there are learners who need attention).

Your dashboard shows:
- **Stat cards** at the top — click any of them to jump straight to the related page:
  - **Total Learners** → Users page
  - **Course Library** → Reports
  - **Average Pass Rate** → Reports
  - **Pending Reviews** → Support Queue
- **Batch Completion Rate** chart — how far along each active batch is. You can click **Export CSV** to download this.
- **Assessment Results** chart — a breakdown of Passed / Failed / Not Attempted across all learners.
- **⚠️ Learners Needing Support** — a list of anyone who's failed an assessment. See [Section 4](#4-support-queue) for what to do about it.
- **Recent Activity** — a live feed of learners submitting assessments.

You can also click **Post Announcement** at the top to send a message (Title + Message) that all learners will see on their dashboard.

## 2. Managing Employees (Users Page)

Go to **Users** in the sidebar to see every account in the system — name, email, department, role, and whether they're Active or Inactive. You can search, or filter by Department/Role. Click **Export CSV** to download the full list.

For each employee in the table you can:
- **View** — opens a side panel with their department, designation, location, how many batches they're enrolled in, and their last login.
- **Edit** — change their name, email, department, designation, location, role, or Active/Inactive status.
- **Delete** — permanently removes the employee and all their data (progress, enrollments, everything). You'll be asked to confirm first. This can't be undone.

### Adding a New Employee

Click **Add Employee** at the top of the page. Fill in:
- **Full Name** and **Email** (required)
- **Password** — you set this yourself and hand it to the employee; there's an eye icon to show/hide what you typed while checking it
- **Department**, **Designation**, **Location** (optional)
- **Role** — usually "user" for a trainee; only pick HR/SME/Trainer for staff who need that level of access

Click **Add Employee** to submit.

**Important — after you click Add Employee:**
- The system automatically generates a **User ID** for the new account (you never type this yourself). Once creation succeeds, the form is replaced with a green confirmation box showing the new **User ID** in large text, with a **Copy** button next to it.
- **You must give this User ID and the password you set to the new employee** — that's what they'll use to log in. There's no other way for them to find out their own User ID, so don't skip writing it down or copying it before you close the window.
- Click **Done** once you've saved/shared it.

### Handing over an email between trainees

Some organizations only have a limited pool of email addresses set aside for trainees, which get reused as people are promoted or move on. The system supports this:

- If you type an email that's already attached to an existing account, you'll see an amber warning right in the Add Employee form telling you who currently has that email and whether their account is Active or Inactive.
- If you go ahead and create the new employee anyway, the **previous active account on that email is automatically deactivated** — their history and certificates are kept, they just can no longer log in — and the new employee gets their own separate account with a brand-new User ID. The confirmation screen will also note whose account got deactivated.
- Each person always gets their own dashboard and their own progress, even if several people shared the same email address over time, because login always happens by User ID, not by email.

## 3. Reports

Go to **Reports** in the sidebar for training data across the whole organization. At the top you'll see summary cards: **Total Enrolled**, **Avg Score**, **Pass Rate**, and **Most Active Batch**.

Switch between three views using the tabs:
- **By User** — Learner, Department, Batch, Score, Status (Pending/Passed/Failed)
- **By Batch** — Batch Name, Learners, Avg Score, Status (On Track/At Risk/Needs Help)
- **By Course** — Course Title, Learners, Completion, Avg Score, Status (Effective/Needs Review/Critical)

Use the search box to filter, and **Export CSV** to download whichever view you're currently looking at.

## 4. Support Queue

Go to **Support Queue** to see everyone who's failed an assessment and may need extra help. You can filter by **All**, **Pending Action**, or **Resolved**, and export the list as CSV.

Each learner's card shows which batch they failed, their score, and whether you've already assigned them an extra support course.

- Click **Assign** (or **Reassign** if you've already assigned something) to open the "Assign Support Course" box — pick a course from the dropdown, optionally add a note explaining why, and click **Assign Course**.
- Once a course is assigned, a **Resolve** button appears — click it once you consider the situation handled. It'll then just show as "Resolved."

If there's nothing here, you'll see "All learners are on track."
