# SME Dashboard — User Guide

This guide is for Subject Matter Experts (SMEs). It covers building courses, setting up assessments, creating training batches, and grading learner submissions.

## Logging In

1. Go to the LMS login page.
2. Enter your **User ID** and **Password**, then click **Sign In**.
3. Prefer email? Click **"Sign in with email instead"** to use a one-time code (**Send OTP**) or the **Google** sign-in button.
4. Trouble logging in? Use **Contact IT Support** at the bottom of the page.

## 1. Dashboard Overview

Your dashboard shows four stat cards: **Courses Uploaded**, **Total Batches**, **Learners Enrolled**, and **Pending Validation** (submissions waiting for your review — click it to jump to the review queue). Use the **Courses** and **New Batch** buttons at the top to jump straight into those workflows.

## 2. Building a Course (Course Library)

Go to **Course Library** and click **Upload New Course**. This opens a two-step wizard:

**Step 1 — Course Info:** enter a Course Title, a Category, and a Description.

**Step 2 — Course Levels:** a "Level" here is really a chapter. For each level, give it a title and drop in the file(s) that belong to it — accepted formats are **.pdf, .ppt, .pptx, .mp4, .doc, .docx**. Click **Add Level** to add more chapters. Click **Create Course** when you're done (you'll see an upload progress percentage).

Behind the scenes, each Level becomes a **Chapter** and each file becomes a **Lesson** inside it — the system automatically figures out the lesson type (video, PDF, PPT, or Word doc) from the file you uploaded.

Each course in the library shows a colored banner for its main content type, its category, and how many chapters/lessons it has. Click the **⋮** menu on a course for **View Course**, **Rename**, **Manage Assessment**, or **Delete**. Use **View** to preview it, or **Manage** to go into the Course Builder (see next section).

## 3. Editing a Course (Course Builder)

Click **Manage** on a course to open the builder. On the left you'll see all your chapters — click one to expand it and see its lessons, plus a **Knowledge Check** row (more on that below).

- **Add a lesson:** click **"+ Add File to Module"** inside a chapter. You'll pick a lesson type — **Video**, **PDF Document**, or **Text Content** — then either upload the file (video: .mp4 up to 500MB, or paste a YouTube link instead; PDF: up to 50MB) or type the text content directly. Give it a title and an estimated duration if relevant, then **Save Lesson**.
- **Edit or delete a lesson:** use the pencil/trash icons next to it.
- **Add a chapter:** click **"+ Add Chapter"** at the bottom and give it a title.
- **Edit or delete a chapter:** pencil/trash icons on the chapter row.

### Knowledge Checks

Each chapter can have a short **Knowledge Check** — a quick 3–5 question multiple-choice quiz learners must pass before the next chapter unlocks. Click the Knowledge Check row inside a chapter to set it up: write each question, fill in options A–D, and mark which one is correct. You need at least 2 questions to save it. **Delete Check** removes the whole thing if you no longer want one on that chapter.

A Knowledge Check is separate from the course's overall **Final Assessment** (see next section) — it's a small in-chapter check, not the graded exam.

## 4. Creating the Final Assessment

From the Course Library **⋮** menu, choose **Manage Assessment**. This is a 3-step process:

**Step 1 — Download Template:** click **Download CSV Template** to get a spreadsheet with the right columns (Subject, Question, Option A–D, Correct Answer, Score). Fill it out — leave the option/correct-answer columns blank for descriptive (written-answer) questions instead of multiple choice.

**Step 2 — Upload Assessment Pool:** click **Upload Question Pool** and select your filled-in .csv or .xlsx file. The system reads it and figures out which questions are MCQ vs descriptive automatically.

**Step 3 — Configure Randomization:** for each question type/mark combination the system found (e.g. "1-Mark MCQ," "2-Mark Descriptive"), choose how many of those questions should be randomly picked per attempt — or leave it as "(All)" to always include every one. If your questions have Subjects filled in, you'll see a note that subjects will be evenly distributed. Finally, set the **Time Limit for Each Attempt** (hours/minutes) — the total time is shown live as you adjust it.

Click **Save Assessment Rules** to finish. Learners will now see this as their Final Assessment once they complete all chapters and knowledge checks in the course.

## 5. Batches

A **batch** is a training run — a group of learners assigned a set of courses over a date range.

**Creating a batch:** go to **Batches** → **Create Batch**. It's a 4-step wizard:
1. **Batch Info** — name, description, start date (required), end date.
2. **Eligibility** — optional filters (Department, Designation, Division) that narrow down who shows up as available to add later. This doesn't auto-enroll anyone by itself.
3. **Course Selection** — pick which courses belong to this batch from your library, and drag to set the order learners will see them in.
4. **Assign Users** — search/filter the eligible pool and manually pick which specific learners go into this batch.

Click **Launch Batch** to finish (this button stays disabled until you've picked at least one course).

**Managing a batch:** from the Batches list, click **View** to see batch details — enrolled learners with their progress bars and scores, courses included, and an **Export** button for a CSV of learners. Click **Manage** to edit any of the 4 steps above, or the trash icon to delete the batch entirely.

## 6. Reviewing Learner Submissions

When a learner finishes the Final Assessment, it lands in your **Review Queue** for grading — specifically, any question you set up as "descriptive" (written-answer) needs a human to score it; MCQs are graded automatically.

Go to **Review Queue**, filter by **All / Pending / Approved / Rejected**, and search or filter by department if needed. There's a 24-hour window once you claim a submission — after that it goes back to being available for anyone to claim.

- Click **Claim & Review** to take a submission and open it for grading.
- If you're not ready to finish it yet, you can **Unclaim** it so someone else can pick it up.
- Click a row to expand a **Subject-wise Score** breakdown without fully opening it.

**Grading a submission:** on the review page, you'll see each question — MCQs are marked correct/incorrect automatically, and for each descriptive question you type a **Score** (up to its max marks). As you score, a live **Final Score Breakdown** panel updates showing the auto-graded MCQ total, your graded total, and whether the learner is currently tracking to pass (80% or higher) or fail. Write your **SME Feedback** (required) explaining your decision, then click **Approve Submission** or **Reject Submission**. Note: Approve is blocked until every descriptive question has a score.

After you approve or reject, the submission moves on to a Trainer for final validation.
