# TechNexus

**TechNexus** is a full-stack publishing and community discussion platform built with Node.js, Express, MongoDB, and EJS. Anyone can browse posts and read discussions publicly, while signing up or signing in unlocks posting, commenting, replying, saving, reposting, and full profile management.

- **Live App:** https://tech-nexus-rho.vercel.app
- **Repository:** https://github.com/Akash-Deshmane/TechNexus

---

## Introduction

TechNexus provides a clean, social-media-style space where users can share articles across technology, science, nature, stories, and more. Every post card displays its author and a live discussion preview right on the dashboard, and individual post pages feature nested comment threads along with optional AI-generated summaries.

---

## Architecture

The application follows the **Model-View-Controller (MVC)** architectural pattern and is configured to run both locally and on **Vercel Serverless Functions**:

- **Models (`models/`)**: Mongoose schemas for `User`, `Post`, and `Thread` (nested comments/replies).
- **Views (`views/`)**: Server-side rendered **EJS** templates styled with Bootstrap 5.3, Bootstrap Icons, and **Inter** typography.
- **Routes (`routes/`) & Entry (`app.js`, `api/index.js`)**: Express routes for authentication, post CRUD, save/repost toggles, nested comment CRUD, and profile management.
- **Middleware (`middleware/`)**: Cookie-based JWT verification (`checkForAuthenticationCookie`) and route protection (`requireAuth`) with safe post-login/register redirects.
- **Serverless Readiness**: `api/index.js` exports the Express app for Vercel, `vercel.json` bundles `views/**` and rewrites traffic, `ensureDbConnected()` caches the MongoDB connection promise to avoid cold-start race conditions, and Multer automatically falls back to `os.tmpdir()` when running on Vercel.

---

## Key Features

### Access Control & Authentication
- **Public Reading**: Guests can browse the dashboard (`/`), filter by category, open any post (`/post/:id`), and read the full discussion without logging in.
- **Protected Actions**: Creating/editing/deleting posts, commenting, replying, editing/deleting comments, saving, reposting, and accessing `/profile` require authentication via `requireAuth` (returning `401` JSON for non-HTML API requests and redirecting browser users to Sign In with a safe `redirect` back to where they came from).
- **Secure Cookies**: JWT tokens stored in `httpOnly`, `sameSite: "lax"` cookies (`secure` enabled on Vercel HTTPS).
- **Ownership Checks**: Users can only edit or delete their own posts, comments, replies, and account.
- **Streamlined Sign Up**: Collects **Full Name**, **Nickname (username)**, **Gender** (`Male`, `Female`, `Other`), **Email**, and **Password** with server-side validation and duplicate-email handling.
- **Fast DB Error Handling**: Fail-fast `503` feedback on sign-in/sign-up if MongoDB is disconnected instead of hanging or showing misleading password errors.

### Navigation & Dashboard
- **Minimal Navbar**:
  - *Logged out*: `Add Post` | `Create Account` | `Sign In`
  - *Logged in*: `Add Post` | `Profile` *(single profile hub — Logout lives inside Profile)*
- **Dashboard Home Section**: Dedicated **Home** header, **Category** filter dropdown, and animated **Reload** icon button.
- **17 Categories**: `Reviews`, `News`, `Guides`, `Stories`, `AI & Tech`, `Discovery`, `Space`, `Biology`, `Chemistry`, `Mathematics`, `Geography`, `Environment`, `Weather`, `Vehicles`, `Languages`, `Animals`, and `Trees` *(plus `All` on the filter; legacy `Other` removed)*.
- **Post Cards**: Show cover image, author avatar/name/`@nickname`, category badge, **Discussion (`N`)** preview with the latest 2 comments, **Open**, **Discussion**, **Save**, and **Repost** icon buttons.

### Discussions & Comments
- **Public Threads**: Every user can see who wrote each post and read all comments and nested replies with timestamps.
- **Participate When Logged In**: Any signed-in user can comment or reply on any post; guests see **Sign In** and **Register** buttons that return them straight to the post.
- **Inline Edit & Delete Icons**: Authors can edit (inline editor) or delete their own comments and replies both on the post page and from their Profile.

### Profile Hub (`/profile`)
- **User Information**: Profile picture with **Add/Change** and **Remove** options (JPG/JPEG/PNG/WEBP, max 5 MB), **Name** and **Username** with inline **edit icons**, **Email**, **Gender**, **Logout**, and **Delete Profile**.
- **4 Organized Tabs**:
  - **My Posts** — Open, Edit, Save, Repost, and Delete icons
  - **Saved Posts** — Open, Unsave, and Repost icons
  - **Reposted** — Open, Save, and Remove Repost icons
  - **My Comments** — Comment/Reply badge, text, timestamp, clickable link to the post, plus inline Edit & Delete icons

### UI, Theme & AI
- **Light (White) & Dark Themes**: Clean `#ffffff` light theme and `#121212` / `#1e1e1e` dark theme synced with Bootstrap's `data-bs-theme` and persisted in `localStorage`.
- **Modern Typography**: Global **`Inter`** font stack with system-UI fallbacks and Bootstrap Icons across all views.
- **AI Summarization**: Optional post summarization via the **Hugging Face Inference API** (`facebook/bart-large-cnn`) with graceful fallback when offline or unconfigured.

---

## Tech Stack

- **Frontend**: EJS, HTML5, CSS3, Bootstrap 5.3, Bootstrap Icons, Google Fonts (`Inter`)
- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JSON Web Tokens (`jsonwebtoken`) & Node.js `crypto` HMAC-SHA256 salted password hashing
- **File Uploads**: Multer (local `public/` in dev, `os.tmpdir()` on Vercel)
- **AI Summarization**: Axios + Hugging Face Inference API
- **Deployment**: Vercel (Serverless Functions + GitHub auto-deploy)

---

## Database Schema

TechNexus uses **MongoDB** with three collections:

- **`users`**: `fullName`, `nickname`, `gender` (`Male` | `Female` | `Other`), `email` (unique), `salt`, `password` (hashed), `profileImageURL`, `role`, `savedPosts` (refs to `post`), `repostedPosts` (refs to `post`), timestamps.
- **`posts`**: `title`, `body`, `category` (default: `reviews`), `imageURL`, `postImage[]`, `createdBy` (ref to `user`), timestamps.
- **`threads`**: `content`, `postId` (ref to `post`), `createdBy` (ref to `user`), `parentThreadId` (null for top-level comments, ref to `thread` for replies), timestamps.

---

## Project Structure

```text
TechNexus/
├── api/
│   └── index.js              # Vercel serverless handler exporting Express app
├── middleware/
│   └── authentication.js     # JWT cookie parser & requireAuth middleware
├── models/
│   ├── post.js               # Post schema
│   ├── thread.js             # Comment & reply schema
│   └── user.js               # User schema (with savedPosts & repostedPosts)
├── public/
│   ├── css/                  # theme.css (Light/Dark + Inter) & profile.css
│   └── images/               # Static/default images
├── routes/
│   ├── post.js               # Post CRUD, save/repost, comment/reply CRUD
│   └── user.js               # Sign up, sign in, logout & safe redirects
├── services/
│   ├── authentication.js     # JWT sign & verify
│   └── multerConfig.js       # Post image upload config
├── views/
│   ├── partials/             # head, nav, nav2, forms, themeScript, trending
│   ├── addPost.ejs
│   ├── editPost.ejs
│   ├── home.ejs
│   ├── post.ejs
│   ├── profile.ejs
│   ├── signin.ejs
│   └── signup.ejs
├── app.js                    # Express app, DB connection cache & profile routes
├── package.json
└── vercel.json               # Vercel functions & rewrite configuration
```

---

## Getting Started (Local Development)

### Prerequisites
- Node.js (v18+)
- MongoDB running locally **or** a MongoDB Atlas connection string
- Hugging Face API token *(optional, for AI post summaries)*

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/Akash-Deshmane/TechNexus.git
   ```
2. Install dependencies:
   ```bash
   cd TechNexus
   npm install
   ```
3. Create a `.env` file in the root directory:
   ```env
   dbPass=mongodb://127.0.0.1:27017/technexus
   JWT_SECRET=replace_with_a_strong_secret
   HF_API_TOKEN=your_hugging_face_api_token
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:8000` in your browser.

---

## Deployment on Vercel

This repository is pre-configured for Vercel via `vercel.json` and `api/index.js`.

1. **Create a Cloud Database**: Set up a free cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas), create a DB user, and allow `0.0.0.0/0` under **Network Access**.
2. **Import into Vercel**: Connect `Akash-Deshmane/TechNexus` on [vercel.com](https://vercel.com) (every push to `main` auto-deploys).
3. **Configure Environment Variables** (*Settings → Environment Variables*):

| Variable | Required | Description |
| :--- | :---: | :--- |
| `dbPass` | Yes | MongoDB Atlas connection URI (`mongodb+srv://...`) |
| `JWT_SECRET` | Recommended | Secret key used to sign JWT auth cookies |
| `HF_API_TOKEN` | Optional | Hugging Face token for automatic post summaries |

4. **Redeploy** after adding or updating environment variables so the live deployment picks them up.

> **Note on Production Uploads:** Vercel's serverless filesystem (`/tmp`) is ephemeral and request payloads are capped at **4.5 MB**. For permanent image storage in production, migrate uploads to a cloud provider such as **Cloudinary**, **Vercel Blob**, or **AWS S3**.

---

*Keep it civilized :)*
