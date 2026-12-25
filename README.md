# TechNexus

**TechNexus** is a full-stack publishing and community discussion platform built with **React.js (Vite)**, **Node.js**, **Express.js**, and **MongoDB Atlas**. Anyone can browse posts and read discussions publicly, while signing up or signing in unlocks posting, commenting, replying, saving, reposting, and full profile management.

- **Live App:** https://tech-nexus-rho.vercel.app
- **Repository:** https://github.com/Akash-Deshmane/TechNexus

---

## Introduction

TechNexus provides a clean, social-media-style space where users can share articles across technology, science, nature, stories, and more. Every post card displays its author and a live discussion preview right on the dashboard, and individual post pages feature nested comment threads along with optional AI-generated summaries.

---

## Architecture

TechNexus uses a decoupled **React SPA + Express JSON REST API** architecture deployed on **Vercel**:

- **Frontend (`client/`)**: React.js (Vite) + React Router SPA styled with Bootstrap 5.3, Bootstrap Icons, and **Inter** typography, with `AuthContext` and `ThemeContext` (Light white / Dark theme persisted in `localStorage`).
- **Backend API (`routes/api.js`, `app.js`, `api/index.js`)**: Express RESTful API returning JSON for auth, posts, save/repost toggles, nested comment CRUD, and profile management.
- **Database (`models/`)**: MongoDB Atlas with Mongoose ODM (`User`, `Post`, and `Thread` schemas).
- **Middleware (`middleware/authentication.js`)**: Cookie-based JWT verification (`checkForAuthenticationCookie`) and route protection (`requireAuth`, returning `401` JSON for `/api/*`).
- **Vercel Deployment (`vercel.json`)**: Uses `"framework": null` to build the Vite frontend into `dist/` (served from Vercel's CDN) while routing `/api/*`, `/uploads/*`, and `/profilePics/*` to the Express serverless handler (`api/index.js`) with SPA fallback to `/index.html`.
- **Serverless Resilience**: `ensureDbConnected()` caches the MongoDB connection promise to avoid cold-start race conditions, and Multer automatically falls back to `os.tmpdir()` on Vercel.

---

## Key Features

### Access Control & Authentication
- **Public Reading**: Guests can browse the dashboard (`/`), filter by category, open any post (`/post/:id`), and read the full discussion without logging in.
- **Protected Actions**: Creating/editing/deleting posts, commenting, replying, editing/deleting comments, saving, reposting, and accessing `/profile` require authentication (both client-side via `ProtectedRoute` and server-side via `requireAuth`), preserving safe post-login/register redirects.
- **Secure Cookies**: JWT tokens stored in `httpOnly`, `sameSite: "lax"` cookies (`secure` enabled on Vercel HTTPS).
- **Ownership Checks**: Users can only edit or delete their own posts, comments, replies, and account.
- **Streamlined Sign Up**: Collects **Full Name**, **Nickname (username)**, **Gender** (`Male`, `Female`, `Other`), **Email**, and **Password** with server-side validation and duplicate-email handling.
- **Fast DB Error Handling**: Fail-fast `503` JSON feedback on sign-in/sign-up if MongoDB is disconnected.

### Navigation & Dashboard
- **Minimal Navbar**:
  - *Logged out*: `Add Post` | `Create Account` | `Sign In`
  - *Logged in*: `Add Post` | `Profile` *(single profile hub — Logout lives inside Profile)*
- **Dashboard Home Section**: Dedicated **Home** header, **Category** filter dropdown, and animated **Reload** icon button.
- **17 Categories**: `Reviews`, `News`, `Guides`, `Stories`, `AI & Tech`, `Discovery`, `Space`, `Biology`, `Chemistry`, `Mathematics`, `Geography`, `Environment`, `Weather`, `Vehicles`, `Languages`, `Animals`, and `Trees` *(plus `All` on the filter; legacy `Other` removed)*.
- **Post Cards**: Cover image, author avatar/name/`@nickname`, category badge, **Discussion (`N`)** preview with the latest 2 comments, **Open**, **Discussion**, **Save**, and **Repost** icon buttons.

### Discussions & Comments
- **Public Threads**: Every user can see who wrote each post and read all comments and nested replies with timestamps.
- **Participate When Logged In**: Any signed-in user can comment or reply on any post; guests see **Sign In** and **Register** buttons that return them straight to the post.
- **Inline Edit & Delete Icons**: Authors can edit or delete their own comments and replies both on the post page and from their Profile.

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
- **AI Summarization**: Optional post summarization via the **Hugging Face Inference API** (`facebook/bart-large-cnn`) with graceful fallback when unconfigured.

---

## REST API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/auth/me` | Optional | Get current authenticated user |
| `POST` | `/api/auth/signin` | Public | Sign in and set `httpOnly` JWT cookie |
| `POST` | `/api/auth/signup` | Public | Register user and set `httpOnly` JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear auth cookie |
| `GET` | `/api/posts?category=...` | Public | List posts with author, comment count & preview |
| `GET` | `/api/posts/:id` | Public | Get post, nested threads & optional AI summary |
| `POST` | `/api/posts` | Required | Create post (`multipart/form-data`) |
| `PUT` | `/api/posts/:id` | Owner | Update post |
| `DELETE` | `/api/posts/:id` | Owner | Delete post, child threads & saved/repost refs |
| `POST` | `/api/posts/:id/save` | Required | Toggle save/unsave |
| `POST` | `/api/posts/:id/repost` | Required | Toggle repost/unrepost |
| `POST` | `/api/posts/:id/comments` | Required | Add comment or nested reply |
| `PUT` | `/api/comments/:commentId` | Owner | Edit comment or reply |
| `DELETE` | `/api/comments/:commentId` | Owner | Delete comment (and child replies) |
| `GET` | `/api/profile` | Required | Fetch user info, posts, saved, reposted & comments |
| `PATCH` | `/api/profile` | Required | Update Name and/or Username |
| `POST` | `/api/profile/avatar` | Required | Upload/change profile picture |
| `DELETE` | `/api/profile/avatar` | Required | Remove custom avatar & reset to default |
| `DELETE` | `/api/profile` | Required | Permanently delete account |

---

## Tech Stack

- **Frontend**: React.js, Vite, React Router DOM, Bootstrap 5.3, Bootstrap Icons, Google Fonts (`Inter`)
- **Backend**: Node.js, Express.js, RESTful APIs
- **Database**: MongoDB Atlas with Mongoose ODM
- **Authentication**: JSON Web Tokens (`jsonwebtoken`) & Node.js `crypto` HMAC-SHA256 salted password hashing
- **File Uploads**: Multer (local `public/` in dev, `os.tmpdir()` on Vercel)
- **AI Summarization**: Axios + Hugging Face Inference API
- **Deployment**: Vercel (Static CDN + Serverless Functions + GitHub auto-deploy)

---

## Database Schema

TechNexus uses **MongoDB** with three collections:

- **`users`**: `fullName`, `nickname`, `gender` (`Male` | `Female` | `Other`), `email` (unique), `salt`, `password` (hashed), `profileImageURL` (default: `/images/download.jpeg`), `role`, `savedPosts` (refs to `post`), `repostedPosts` (refs to `post`), timestamps.
- **`posts`**: `title`, `body`, `category` (default: `reviews`), `imageURL`, `postImage[]`, `createdBy` (ref to `user`), timestamps.
- **`threads`**: `content`, `postId` (ref to `post`), `createdBy` (ref to `user`), `parentThreadId` (null for top-level comments, ref to `thread` for replies), timestamps.

---

## Project Structure

```text
TechNexus/
├── api/
│   └── index.js                # Vercel serverless handler exporting Express app
├── client/                     # React.js + Vite frontend SPA
│   ├── public/images/          # Static images served via CDN
│   ├── src/
│   │   ├── components/         # Navbar, PostCard, ProtectedRoute, Avatar
│   │   ├── context/            # AuthContext, ThemeContext
│   │   ├── pages/              # Home, Post, AddPost, EditPost, Profile, SignIn, SignUp
│   │   ├── api.js              # Fetch helper with credentials
│   │   ├── constants.js        # Shared categories & default avatar
│   │   ├── App.jsx             # Router & providers
│   │   ├── index.css           # Light/Dark themes & Inter typography
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js          # Dev proxy to :8000 & build -> ../dist
├── middleware/
│   └── authentication.js       # JWT cookie parser & requireAuth middleware
├── models/                     # Mongoose schemas (user, post, thread)
├── routes/
│   └── api.js                  # Express JSON REST API (/api/*)
├── services/                   # JWT auth & Multer config
├── app.js                      # Express app, DB connection cache & SPA fallback
├── package.json
└── vercel.json                 # Vercel static dist + serverless API config
```

---

## Getting Started (Local Development)

### Prerequisites
- Node.js (v18+)
- MongoDB running locally **or** a MongoDB Atlas connection string
- Hugging Face API token *(optional, for AI post summaries)*

### Installation & Run
1. Clone the repository and install both backend & frontend dependencies:
   ```bash
   git clone https://github.com/Akash-Deshmane/TechNexus.git
   cd TechNexus
   npm install
   npm --prefix client install
   ```
2. Create a `.env` file in the root directory:
   ```env
   dbPass=mongodb://127.0.0.1:27017/technexus
   JWT_SECRET=replace_with_a_strong_secret
   HF_API_TOKEN=your_hugging_face_api_token
   ```
3. Start development servers in two terminals:
   ```bash
   # Terminal 1: Express API on http://localhost:8000
   npm run dev

   # Terminal 2: React (Vite) dev server on http://localhost:5173
   npm run client
   ```
4. Or build and run production locally on a single port (`http://localhost:8000`):
   ```bash
   npm run build
   npm start
   ```

---

## Deployment on Vercel

1. **Create a Cloud Database**: Set up a free cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas), create a DB user, and allow `0.0.0.0/0` under **Network Access**.
2. **Import into Vercel**: Connect `Akash-Deshmane/TechNexus` on [vercel.com](https://vercel.com) — `vercel.json` handles install, Vite build, `dist/` output, and `/api/*` routing automatically.
3. **Configure Environment Variables** (*Settings → Environment Variables*):

| Variable | Required | Description |
| :--- | :---: | :--- |
| `dbPass` | Yes | MongoDB Atlas connection URI (`mongodb+srv://...`) |
| `JWT_SECRET` | Recommended | Secret key used to sign JWT auth cookies |
| `HF_API_TOKEN` | Optional | Hugging Face token for automatic post summaries |

4. **Redeploy** after adding or updating environment variables.

> **Note on Production Uploads:** Vercel's serverless filesystem (`/tmp`) is ephemeral and request payloads are capped at **4.5 MB**. For permanent image storage in production, migrate uploads to **Cloudinary**, **Vercel Blob**, or **AWS S3**.

---

*Keep it civilized :)*
