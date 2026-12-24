const path = require("path");
const os = require("os");
const fs = require("fs");
const express = require("express");
const mongoose = require("mongoose");
const cookieParser = require("cookie-parser");
const multer = require("multer"); 
const userRoute = require('./routes/user');
const postRoute = require("./routes/post");
const apiRoute = require("./routes/api");
const { checkForAuthenticationCookie, requireAuth } = require("./middleware/authentication");
const Post = require("./models/post");
const User = require("./models/user");
const Thread = require("./models/thread");
const methodOverride = require("method-override");
const dotenv = require('dotenv');
dotenv.config();

const app = express();

app.use(express.static(path.join(__dirname, "public")));
if (process.env.VERCEL) {
    app.use("/uploads", express.static(path.join(os.tmpdir(), "uploads")));
    app.use("/profilePics", express.static(path.join(os.tmpdir(), "ProfilePics")));
} else {
    app.use("/uploads", express.static(path.join(__dirname, "public", "uploads")));
    app.use("/profilePics", express.static(path.join(__dirname, "public", "ProfilePics")));
}

app.use(methodOverride("_method"));

// MongoDB connection (cached promise prevents serverless cold-start race conditions)
let connectionPromise = null;
async function ensureDbConnected() {
    if (mongoose.connection.readyState === 1 || !process.env.dbPass) {
        return;
    }
    if (!connectionPromise) {
        connectionPromise = mongoose
            .connect(process.env.dbPass, {
                serverSelectionTimeoutMS: 5000,
            })
            .then(() => {
                console.log("DB connected");
            })
            .catch(err => {
                console.error("DB connection error:", err.message);
            })
            .finally(() => {
                connectionPromise = null;
            });
    }
    await connectionPromise;
}

// Initial connection attempt
ensureDbConnected();

// Serverless DB reconnect middleware to ensure connection on cold starts
app.use(async (req, res, next) => {
    await ensureDbConnected();
    next();
});

app.set('view engine', 'ejs');
app.set("views", path.join(__dirname, "views"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(checkForAuthenticationCookie("token"));

app.use("/api", apiRoute);

// Serve built React (Vite) frontend when dist/ exists
const distDir = path.join(__dirname, "dist");
const hasReactBuild = fs.existsSync(path.join(distDir, "index.html"));
if (hasReactBuild) {
    app.use(express.static(distDir));
    app.get("/", (req, res) => res.sendFile(path.join(distDir, "index.html")));
    app.get("/signin", (req, res) => res.sendFile(path.join(distDir, "index.html")));
    app.get("/signup", (req, res) => res.sendFile(path.join(distDir, "index.html")));
    app.get("/profile", (req, res) => res.sendFile(path.join(distDir, "index.html")));
    app.get("/add-post", (req, res) => res.sendFile(path.join(distDir, "index.html")));
    app.get("/post/*", (req, res) => res.sendFile(path.join(distDir, "index.html")));
}

app.get("/", async (req, res) => {
    const selectedCategory = req.query.category;
    let posts = [];
    let name = null;
    let savedIds = [];
    let repostedIds = [];

    try {
        if (mongoose.connection.readyState === 1) {
            const filter =
                selectedCategory && selectedCategory.toLowerCase() !== "all"
                    ? { category: selectedCategory }
                    : {};

            posts = await Post.find(filter)
                .populate("createdBy", "fullName nickname profileImageURL")
                .sort({ createdAt: -1 })
                .lean();

            if (posts.length > 0) {
                const postIds = posts.map(p => p._id);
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

                posts = posts.map(p => {
                    const list = commentsByPost.get(p._id.toString()) || [];
                    return {
                        ...p,
                        commentCount: list.length,
                        recentComments: list.slice(0, 2),
                    };
                });
            }

            if (req.user) {
                const userObj = await User.findById(req.user._id).select("fullName savedPosts repostedPosts");
                if (userObj) {
                    name = userObj.fullName;
                    savedIds = (userObj.savedPosts || []).map(id => id.toString());
                    repostedIds = (userObj.repostedPosts || []).map(id => id.toString());
                }
            }
        }
    } catch (err) {
        console.error("Error loading home page posts:", err.message);
    }

    res.render('home', {
        name: name,
        user: req.user || null,
        post: posts,
        selectedCategory: selectedCategory || "",
        savedIds,
        repostedIds,
    });
});


app.get('/profile', requireAuth, async (req, res) => {
    const user = await User.findById(req.user._id)
        .select("fullName nickname gender email profileImageURL savedPosts repostedPosts")
        .populate({ path: "savedPosts", populate: { path: "createdBy", select: "fullName nickname" } })
        .populate({ path: "repostedPosts", populate: { path: "createdBy", select: "fullName nickname" } });

    if (!user) {
        return res.clearCookie("token").redirect("/user/signin");
    }

    const userPost = await Post.find({ createdBy: req.user._id }).sort({ createdAt: -1 });
    const savedPosts = (user.savedPosts || []).filter(Boolean);
    const repostedPosts = (user.repostedPosts || []).filter(Boolean);
    const savedIds = savedPosts.map(p => p._id.toString());
    const repostedIds = repostedPosts.map(p => p._id.toString());

    const userComments = await Thread.find({ createdBy: req.user._id })
        .populate("postId", "title category")
        .sort({ createdAt: -1 })
        .lean();

    res.render('profile', {
        pic: user.profileImageURL,
        name: user.fullName,
        user: user,
        post: userPost,
        savedPosts,
        repostedPosts,
        savedIds,
        repostedIds,
        userComments,
        message: req.query.message || null,
        error: req.query.error || null,
    });
});

app.post("/profile/update", requireAuth, async (req, res) => {
    try {
        const updates = {};
        if (typeof req.body.fullName === "string") {
            const trimmedName = req.body.fullName.trim();
            if (!trimmedName) {
                return res.redirect("/profile?error=Name+cannot+be+empty");
            }
            updates.fullName = trimmedName;
        }
        if (typeof req.body.nickname === "string") {
            const trimmedNickname = req.body.nickname.trim();
            if (!trimmedNickname) {
                return res.redirect("/profile?error=Username+cannot+be+empty");
            }
            updates.nickname = trimmedNickname;
        }

        if (Object.keys(updates).length > 0) {
            await User.findByIdAndUpdate(req.user._id, updates);
        }

        return res.redirect("/profile?message=Profile+updated+successfully");
    } catch (error) {
        console.error("Profile update error:", error);
        return res.redirect("/profile?error=Could+not+update+profile");
    }
});

const profilePicDir = process.env.VERCEL
    ? path.join(os.tmpdir(), "ProfilePics")
    : path.join(__dirname, "public", "ProfilePics");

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

app.post("/profile/avatar", requireAuth, (req, res) => {
    profilePicUpload.single("profilePic")(req, res, async (err) => {
        if (err) {
            return res.redirect(`/profile?error=${encodeURIComponent(err.message || "Error uploading image")}`);
        }
        if (!req.file) {
            return res.redirect("/profile?error=Please+select+an+image+file");
        }
        try {
            const user = await User.findById(req.user._id).select("profileImageURL");
            if (!user) {
                removeCustomProfilePic(`/profilePics/${req.file.filename}`);
                return res.clearCookie("token").redirect("/user/signin");
            }
            const oldPic = user.profileImageURL;
            await User.findByIdAndUpdate(req.user._id, {
                profileImageURL: `/profilePics/${req.file.filename}`,
            });
            removeCustomProfilePic(oldPic);
            return res.redirect("/profile?message=Profile+picture+updated");
        } catch (error) {
            console.error("Avatar update error:", error);
            return res.redirect("/profile?error=Could+not+update+profile+picture");
        }
    });
});

app.post("/profile/avatar/remove", requireAuth, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select("profileImageURL");
        if (!user) {
            return res.clearCookie("token").redirect("/user/signin");
        }
        const oldPic = user.profileImageURL;
        await User.findByIdAndUpdate(req.user._id, {
            profileImageURL: "/images/default.png",
        });
        removeCustomProfilePic(oldPic);
        return res.redirect("/profile?message=Profile+picture+removed");
    } catch (error) {
        console.error("Avatar remove error:", error);
        return res.redirect("/profile?error=Could+not+remove+profile+picture");
    }
});

app.delete("/profile/:id", requireAuth, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.status(404).json({ success: false, message: "Post not found" });
        }
        if (post.createdBy.toString() !== req.user._id.toString()) {
            return res.status(403).json({ success: false, message: "Not authorized to delete this post" });
        }
        await Post.findByIdAndDelete(req.params.id);
        await Thread.deleteMany({ postId: req.params.id });
        await User.updateMany(
            {},
            { $pull: { savedPosts: req.params.id, repostedPosts: req.params.id } }
        );
        res.redirect("/profile");
    } catch (error) {
        res.status(500).json({ success: false, message: "Error deleting post" });
    }
});

app.delete("/profile/user/:id", requireAuth, async (req, res) => {
    console.log("DELETE /profile/user/:id route hit");
    try {
        if (req.params.id !== req.user._id.toString()) {
            return res.status(403).json({ success: false, message: "Not authorized to delete this account" });
        }
        await User.findByIdAndDelete(req.params.id);
        res.clearCookie("token").redirect("/user/signup");
    } catch (error) {
        res.status(500).json({ success: false, message: "Error deleting account" });
    }
});

app.get('/profile/editProfile', requireAuth, async (req,res)=>{  
    const Name = await User.findById(req.user._id).select("fullName");
    if (!Name) {
        return res.clearCookie("token").redirect("/user/signin");
    }
    console.log(Name);
    console.log("hello");

    res.render('editProfile',{
        name:Name.fullName,
        user: req.user,
    });
})



app.use("/user",userRoute);
app.use("/post",postRoute);

if (hasReactBuild) {
    app.get("*", (req, res, next) => {
        if (
            req.path.startsWith("/api/") ||
            req.path.startsWith("/uploads/") ||
            req.path.startsWith("/profilePics/") ||
            req.path.startsWith("/images/")
        ) {
            return next();
        }
        return res.sendFile(path.join(distDir, "index.html"));
    });
}


if (require.main === module) {
    const PORT = process.env.PORT || 8000;
    app.listen(PORT, () => {
        console.log(`Server started on port ${PORT}!`);
    });
}

module.exports = app;