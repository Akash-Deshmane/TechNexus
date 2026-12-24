const path = require("path");
const os = require("os");
const fs = require("fs");
const { Router } = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const axios = require("axios");

const User = require("../models/user");
const Post = require("../models/post");
const Thread = require("../models/thread");
const postUpload = require("../services/multerConfig");
const { requireAuth } = require("../middleware/authentication");

const router = Router();

const DEFAULT_AVATAR = "/images/download.jpeg";
const ALLOWED_GENDERS = ["Male", "Female", "Other"];

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: Boolean(process.env.VERCEL),
};

const profilePicDir = process.env.VERCEL
  ? path.join(os.tmpdir(), "ProfilePics")
  : path.join(__dirname, "..", "public", "ProfilePics");

if (!fs.existsSync(profilePicDir)) {
  fs.mkdirSync(profilePicDir, { recursive: true });
}

const profilePicUpload = multer({
  storage: multer.diskStorage({
    destination: function (req, file, cb) {
      if (!fs.existsSync(profilePicDir)) {
        fs.mkdirSync(profilePicDir, { recursive: true });
      }
      cb(null, profilePicDir);
    },
    filename: function (req, file, cb) {
      const safeName = file.originalname.replace(/\s+/g, "_");
      cb(null, `${Date.now()}-${safeName}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, JPEG, PNG, and WEBP images are allowed."));
    }
  },
});

function removeCustomProfilePic(imageURL) {
  if (typeof imageURL === "string" && imageURL.startsWith("/profilePics/")) {
    const filePath = path.join(profilePicDir, path.basename(imageURL));
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error("Error removing old profile pic:", err.message);
      }
    }
  }
}

function normalizeImagePath(url) {
  if (!url) return null;
  if (url.startsWith("/") || url.startsWith("http")) return url;
  return `/${url}`;
}

function serializeUser(userDoc) {
  if (!userDoc) return null;
  return {
    _id: userDoc._id.toString(),
    fullName: userDoc.fullName,
    nickname: userDoc.nickname || "",
    gender: userDoc.gender || "",
    email: userDoc.email,
    profileImageURL: userDoc.profileImageURL || DEFAULT_AVATAR,
    savedPosts: (userDoc.savedPosts || []).map((p) =>
      typeof p === "object" && p !== null && p._id ? p._id.toString() : p.toString()
    ),
    repostedPosts: (userDoc.repostedPosts || []).map((p) =>
      typeof p === "object" && p !== null && p._id ? p._id.toString() : p.toString()
    ),
    createdAt: userDoc.createdAt,
  };
}

function ensureDbReady(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      error: "Database is not connected. Please try again once the database is configured.",
    });
    return false;
  }
  return true;
}

async function getSummary(text) {
  if (!text || !process.env.HF_API_TOKEN) {
    return null;
  }
  try {
    const response = await axios.post(
      "https://api-inference.huggingface.co/models/facebook/bart-large-cnn",
      { inputs: text.slice(0, 1500) },
      {
        headers: {
          Authorization: `Bearer ${process.env.HF_API_TOKEN}`,
        },
        timeout: 12000,
      }
    );
    return response.data[0]?.summary_text || null;
  } catch (error) {
    console.error("Hugging Face summarization error:", error.message);
    return null;
  }
}

// ==================== AUTH ====================

router.get("/auth/me", async (req, res) => {
  if (!req.user) {
    return res.json({ user: null });
  }
  if (mongoose.connection.readyState !== 1) {
    return res.json({ user: null });
  }
  try {
    const userDoc = await User.findById(req.user._id).select(
      "fullName nickname gender email profileImageURL savedPosts repostedPosts createdAt"
    );
    if (!userDoc) {
      res.clearCookie("token", cookieOptions);
      return res.json({ user: null });
    }
    return res.json({ user: serializeUser(userDoc) });
  } catch (err) {
    console.error("GET /api/auth/me error:", err.message);
    return res.json({ user: null });
  }
});

router.post("/auth/signin", async (req, res) => {
  if (!ensureDbReady(res)) return;

  const { email, password } = req.body || {};
  const cleanEmail = typeof email === "string" ? email.trim() : "";

  if (!cleanEmail || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  try {
    const token = await User.matchPass_genToken(cleanEmail, password);
    const userDoc = await User.findOne({ email: cleanEmail }).select(
      "fullName nickname gender email profileImageURL savedPosts repostedPosts createdAt"
    );
    res.cookie("token", token, cookieOptions);
    return res.json({ user: serializeUser(userDoc) });
  } catch (err) {
    console.error("API signin error:", err.message);
    return res.status(401).json({ error: "Incorrect email or password." });
  }
});

router.post("/auth/signup", async (req, res) => {
  if (!ensureDbReady(res)) return;

  const { fullName, nickname, gender, email, password } = req.body || {};
  const cleanEmail = typeof email === "string" ? email.trim() : "";
  const cleanName = typeof fullName === "string" ? fullName.trim() : "";
  const cleanNickname = typeof nickname === "string" ? nickname.trim() : "";

  if (
    !cleanName ||
    !cleanNickname ||
    !gender ||
    !ALLOWED_GENDERS.includes(gender) ||
    !cleanEmail ||
    !password
  ) {
    return res.status(400).json({
      error: "Please fill in all required fields, including nickname and gender.",
    });
  }

  try {
    const created = await User.create({
      profileImageURL: DEFAULT_AVATAR,
      fullName: cleanName,
      nickname: cleanNickname,
      gender,
      email: cleanEmail,
      password,
    });
    const token = await User.matchPass_genToken(cleanEmail, password);
    res.cookie("token", token, cookieOptions);
    return res.status(201).json({ user: serializeUser(created) });
  } catch (err) {
    console.error("API signup error:", err.message);
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ error: "An account with this email already exists." });
    }
    return res
      .status(400)
      .json({ error: "Unable to create account. Please try again." });
  }
});

router.post("/auth/logout", (req, res) => {
  res.clearCookie("token", cookieOptions);
  return res.json({ ok: true });
});

// ==================== POSTS ====================

router.get("/posts", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.json({ posts: [], dbConnected: false });
    }

    const selectedCategory =
      typeof req.query.category === "string" ? req.query.category.trim() : "";
    const filter =
      selectedCategory && selectedCategory.toLowerCase() !== "all"
        ? { category: selectedCategory }
        : {};

    let posts = await Post.find(filter)
      .populate("createdBy", "fullName nickname profileImageURL")
      .sort({ createdAt: -1 })
      .lean();

    if (posts.length > 0) {
      const postIds = posts.map((p) => p._id);
      const allComments = await Thread.find({ postId: { $in: postIds } })
        .populate("createdBy", "fullName nickname profileImageURL")
        .sort({ createdAt: -1 })
        .lean();

      const commentsByPost = new Map();
      for (const comment of allComments) {
        const key = comment.postId.toString();
        if (!commentsByPost.has(key)) {
          commentsByPost.set(key, []);
        }
        commentsByPost.get(key).push(comment);
      }

      posts = posts.map((p) => {
        const list = commentsByPost.get(p._id.toString()) || [];
        return {
          ...p,
          imageURL: normalizeImagePath(p.imageURL),
          postImage: (p.postImage || []).map(normalizeImagePath),
          commentCount: list.length,
          recentComments: list.slice(0, 2),
        };
      });
    }

    return res.json({ posts, dbConnected: true });
  } catch (err) {
    console.error("GET /api/posts error:", err.message);
    return res.status(500).json({ error: "Failed to load posts." });
  }
});

router.get("/posts/:id", async (req, res) => {
  if (!ensureDbReady(res)) return;
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: "Post not found." });
  }

  try {
    const post = await Post.findById(req.params.id)
      .populate("createdBy", "fullName nickname profileImageURL")
      .lean();

    if (!post) {
      return res.status(404).json({ error: "Post not found." });
    }

    const [threads, allReplies, summary] = await Promise.all([
      Thread.find({ postId: req.params.id, parentThreadId: null })
        .populate("createdBy", "fullName nickname profileImageURL")
        .sort({ createdAt: -1 })
        .lean(),
      Thread.find({ postId: req.params.id, parentThreadId: { $ne: null } })
        .populate("createdBy", "fullName nickname profileImageURL")
        .sort({ createdAt: 1 })
        .lean(),
      getSummary(post.body || ""),
    ]);

    const threadsWithReplies = threads.map((thread) => ({
      ...thread,
      replies: allReplies.filter(
        (reply) => reply.parentThreadId.toString() === thread._id.toString()
      ),
    }));

    return res.json({
      post: {
        ...post,
        imageURL: normalizeImagePath(post.imageURL),
        postImage: (post.postImage || []).map(normalizeImagePath),
      },
      threads: threadsWithReplies,
      totalComments: threads.length + allReplies.length,
      summary,
    });
  } catch (err) {
    console.error("GET /api/posts/:id error:", err.message);
    return res.status(500).json({ error: "Failed to load post." });
  }
});

router.post("/posts", requireAuth, (req, res) => {
  if (!ensureDbReady(res)) return;

  postUpload.fields([
    { name: "coverImage", maxCount: 1 },
    { name: "postImages", maxCount: 5 },
  ])(req, res, async (err) => {
    if (err) {
      return res
        .status(400)
        .json({ error: err.message || "Invalid image upload." });
    }

    try {
      const { title, body, category } = req.body || {};
      const cleanTitle = typeof title === "string" ? title.trim() : "";
      const cleanBody = typeof body === "string" ? body.trim() : "";
      const cleanCategory = typeof category === "string" ? category.trim() : "reviews";

      if (!cleanTitle || !cleanBody) {
        return res.status(400).json({ error: "Title and body are required." });
      }

      const imageURL = req.files?.coverImage?.[0]
        ? `/uploads/${req.files.coverImage[0].filename}`
        : null;
      const postImagesURLs = req.files?.postImages
        ? req.files.postImages.map((file) => `/uploads/${file.filename}`)
        : [];

      const newPost = await Post.create({
        title: cleanTitle,
        body: cleanBody,
        category: cleanCategory,
        createdBy: req.user._id,
        imageURL,
        postImage: postImagesURLs,
      });

      return res.status(201).json({ post: newPost });
    } catch (createErr) {
      console.error("POST /api/posts error:", createErr.message);
      return res.status(500).json({ error: "Error creating post." });
    }
  });
});

router.put("/posts/:id", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: "Post not found." });
  }

  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: "Post not found." });
    }
    if (post.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "Not authorized to edit this post." });
    }

    const { title, body, category } = req.body || {};
    const updates = {};
    if (typeof title === "string" && title.trim()) updates.title = title.trim();
    if (typeof body === "string" && body.trim()) updates.body = body.trim();
    if (typeof category === "string" && category.trim()) updates.category = category.trim();

    const updated = await Post.findByIdAndUpdate(req.params.id, updates, {
      new: true,
    });
    return res.json({ post: updated });
  } catch (err) {
    console.error("PUT /api/posts/:id error:", err.message);
    return res.status(500).json({ error: "Error updating post." });
  }
});

router.delete("/posts/:id", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: "Post not found." });
  }

  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: "Post not found." });
    }
    if (post.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "Not authorized to delete this post." });
    }

    await Post.findByIdAndDelete(req.params.id);
    await Thread.deleteMany({ postId: req.params.id });
    await User.updateMany(
      {},
      { $pull: { savedPosts: req.params.id, repostedPosts: req.params.id } }
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/posts/:id error:", err.message);
    return res.status(500).json({ error: "Error deleting post." });
  }
});

router.post("/posts/:id/save", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: "Post not found." });
  }

  try {
    const post = await Post.findById(req.params.id).select("_id");
    if (!post) {
      return res.status(404).json({ error: "Post not found." });
    }
    const user = await User.findById(req.user._id).select("savedPosts");
    if (!user) {
      return res.status(401).json({ error: "Authentication required." });
    }

    const alreadySaved = (user.savedPosts || []).some(
      (id) => id.toString() === post._id.toString()
    );
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      alreadySaved
        ? { $pull: { savedPosts: post._id } }
        : { $addToSet: { savedPosts: post._id } },
      { new: true }
    ).select("savedPosts");

    return res.json({
      saved: !alreadySaved,
      savedPosts: (updated.savedPosts || []).map((id) => id.toString()),
    });
  } catch (err) {
    console.error("POST /api/posts/:id/save error:", err.message);
    return res.status(500).json({ error: "Error saving post." });
  }
});

router.post("/posts/:id/repost", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: "Post not found." });
  }

  try {
    const post = await Post.findById(req.params.id).select("_id");
    if (!post) {
      return res.status(404).json({ error: "Post not found." });
    }
    const user = await User.findById(req.user._id).select("repostedPosts");
    if (!user) {
      return res.status(401).json({ error: "Authentication required." });
    }

    const alreadyReposted = (user.repostedPosts || []).some(
      (id) => id.toString() === post._id.toString()
    );
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      alreadyReposted
        ? { $pull: { repostedPosts: post._id } }
        : { $addToSet: { repostedPosts: post._id } },
      { new: true }
    ).select("repostedPosts");

    return res.json({
      reposted: !alreadyReposted,
      repostedPosts: (updated.repostedPosts || []).map((id) => id.toString()),
    });
  } catch (err) {
    console.error("POST /api/posts/:id/repost error:", err.message);
    return res.status(500).json({ error: "Error reposting post." });
  }
});

// ==================== COMMENTS ====================

router.post("/posts/:id/comments", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: "Post not found." });
  }

  const trimmedContent =
    typeof req.body?.content === "string" ? req.body.content.trim() : "";
  const parentThreadId = req.body?.parentThreadId || null;

  if (!trimmedContent) {
    return res.status(400).json({ error: "Comment content cannot be empty." });
  }

  try {
    const created = await Thread.create({
      content: trimmedContent,
      postId: req.params.id,
      createdBy: req.user._id,
      parentThreadId,
    });
    const populated = await Thread.findById(created._id)
      .populate("createdBy", "fullName nickname profileImageURL")
      .lean();
    return res.status(201).json({ comment: populated });
  } catch (err) {
    console.error("POST /api/posts/:id/comments error:", err.message);
    return res.status(500).json({ error: "Error posting comment." });
  }
});

router.put("/comments/:commentId", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;
  if (!mongoose.Types.ObjectId.isValid(req.params.commentId)) {
    return res.status(404).json({ error: "Comment not found." });
  }

  const trimmedContent =
    typeof req.body?.content === "string" ? req.body.content.trim() : "";
  if (!trimmedContent) {
    return res.status(400).json({ error: "Comment content cannot be empty." });
  }

  try {
    const comment = await Thread.findById(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ error: "Comment not found." });
    }
    if (comment.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "Not authorized to edit this comment." });
    }
    comment.content = trimmedContent;
    await comment.save();
    return res.json({ comment });
  } catch (err) {
    console.error("PUT /api/comments/:commentId error:", err.message);
    return res.status(500).json({ error: "Error editing comment." });
  }
});

router.delete("/comments/:commentId", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;
  if (!mongoose.Types.ObjectId.isValid(req.params.commentId)) {
    return res.status(404).json({ error: "Comment not found." });
  }

  try {
    const comment = await Thread.findById(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ error: "Comment not found." });
    }
    if (comment.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "Not authorized to delete this comment." });
    }

    await Thread.deleteMany({ parentThreadId: comment._id });
    await Thread.findByIdAndDelete(comment._id);
    return res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/comments/:commentId error:", err.message);
    return res.status(500).json({ error: "Error deleting comment." });
  }
});

// ==================== PROFILE ====================

router.get("/profile", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;

  try {
    const userDoc = await User.findById(req.user._id)
      .select("fullName nickname gender email profileImageURL savedPosts repostedPosts createdAt")
      .populate({
        path: "savedPosts",
        populate: { path: "createdBy", select: "fullName nickname profileImageURL" },
      })
      .populate({
        path: "repostedPosts",
        populate: { path: "createdBy", select: "fullName nickname profileImageURL" },
      })
      .lean();

    if (!userDoc) {
      res.clearCookie("token", cookieOptions);
      return res.status(401).json({ error: "Authentication required." });
    }

    const [myPosts, comments] = await Promise.all([
      Post.find({ createdBy: req.user._id }).sort({ createdAt: -1 }).lean(),
      Thread.find({ createdBy: req.user._id })
        .populate("postId", "title category")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const formatPost = (p) => ({
      ...p,
      imageURL: normalizeImagePath(p.imageURL),
      postImage: (p.postImage || []).map(normalizeImagePath),
    });

    const savedPosts = (userDoc.savedPosts || []).filter(Boolean).map(formatPost);
    const repostedPosts = (userDoc.repostedPosts || []).filter(Boolean).map(formatPost);

    return res.json({
      user: serializeUser(userDoc),
      posts: myPosts.map(formatPost),
      savedPosts,
      repostedPosts,
      comments,
    });
  } catch (err) {
    console.error("GET /api/profile error:", err.message);
    return res.status(500).json({ error: "Failed to load profile." });
  }
});

router.patch("/profile", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;

  try {
    const updates = {};
    if (typeof req.body?.fullName === "string") {
      const trimmed = req.body.fullName.trim();
      if (!trimmed) {
        return res.status(400).json({ error: "Name cannot be empty." });
      }
      updates.fullName = trimmed;
    }
    if (typeof req.body?.nickname === "string") {
      const trimmed = req.body.nickname.trim();
      if (!trimmed) {
        return res.status(400).json({ error: "Username cannot be empty." });
      }
      updates.nickname = trimmed;
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
    }).select("fullName nickname gender email profileImageURL savedPosts repostedPosts createdAt");

    return res.json({ user: serializeUser(updated) });
  } catch (err) {
    console.error("PATCH /api/profile error:", err.message);
    return res.status(500).json({ error: "Could not update profile." });
  }
});

router.post("/profile/avatar", requireAuth, (req, res) => {
  if (!ensureDbReady(res)) return;

  profilePicUpload.single("profilePic")(req, res, async (err) => {
    if (err) {
      return res
        .status(400)
        .json({ error: err.message || "Error uploading image." });
    }
    if (!req.file) {
      return res.status(400).json({ error: "Please select an image file." });
    }
    try {
      const user = await User.findById(req.user._id).select("profileImageURL");
      if (!user) {
        removeCustomProfilePic(`/profilePics/${req.file.filename}`);
        res.clearCookie("token", cookieOptions);
        return res.status(401).json({ error: "Authentication required." });
      }
      const oldPic = user.profileImageURL;
      const newURL = `/profilePics/${req.file.filename}`;
      await User.findByIdAndUpdate(req.user._id, { profileImageURL: newURL });
      removeCustomProfilePic(oldPic);
      return res.json({ profileImageURL: newURL });
    } catch (updateErr) {
      console.error("POST /api/profile/avatar error:", updateErr.message);
      return res.status(500).json({ error: "Could not update profile picture." });
    }
  });
});

router.delete("/profile/avatar", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;

  try {
    const user = await User.findById(req.user._id).select("profileImageURL");
    if (!user) {
      res.clearCookie("token", cookieOptions);
      return res.status(401).json({ error: "Authentication required." });
    }
    const oldPic = user.profileImageURL;
    await User.findByIdAndUpdate(req.user._id, {
      profileImageURL: DEFAULT_AVATAR,
    });
    removeCustomProfilePic(oldPic);
    return res.json({ profileImageURL: DEFAULT_AVATAR });
  } catch (err) {
    console.error("DELETE /api/profile/avatar error:", err.message);
    return res.status(500).json({ error: "Could not remove profile picture." });
  }
});

router.delete("/profile", requireAuth, async (req, res) => {
  if (!ensureDbReady(res)) return;

  try {
    const user = await User.findById(req.user._id).select("profileImageURL");
    if (user) {
      removeCustomProfilePic(user.profileImageURL);
    }
    await User.findByIdAndDelete(req.user._id);
    res.clearCookie("token", cookieOptions);
    return res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/profile error:", err.message);
    return res.status(500).json({ error: "Error deleting account." });
  }
});

module.exports = router;
