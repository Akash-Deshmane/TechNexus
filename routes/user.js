const {Router} = require("express");
const mongoose = require('mongoose');
const multer = require('multer');
const User = require('../models/user');
const Post = require('../models/post');
const path = require('path');
const fs = require('fs');
const os = require('os');

const profilePicDir = process.env.VERCEL
    ? path.join(os.tmpdir(), 'ProfilePics')
    : path.resolve('./public/ProfilePics/');

if (!fs.existsSync(profilePicDir)) {
    fs.mkdirSync(profilePicDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        if (!fs.existsSync(profilePicDir)) {
            fs.mkdirSync(profilePicDir, { recursive: true });
        }
        cb(null, profilePicDir); 
    },
    filename: function (req, file, cb) {
        const fileName = `${Date.now()}-${file.originalname}`;
        cb(null, fileName);
    }
});

const upload = multer({ storage: storage });


const router = Router();

function getSafeRedirect(url) {
    if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
        return url;
    }
    return '/';
}

const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(process.env.VERCEL),
};

router.get('/signin', (req, res) => {
    if (req.user) {
        return res.redirect(getSafeRedirect(req.query.redirect));
    }
    return res.render("signin", 
      { 
        currentUrl: req.originalUrl,
        redirect: getSafeRedirect(req.query.redirect),
        message: req.query.message || null,
        user: null,
        name: null,
      });
});

router.get('/signup', (req, res) => {
    const safeRedirect = getSafeRedirect(req.query.redirect);
    if (req.user) {
        return res.redirect(safeRedirect);
    }
    return res.render("signup", 
      {
         currentUrl: req.originalUrl,
         redirect: safeRedirect,
         user: null,
         name: null,
      });
});

router.post('/signin',async (req,res)=>{
    const {email,password,redirect} = req.body;
    const safeRedirect = getSafeRedirect(redirect);

    if (mongoose.connection.readyState !== 1) {
        return res.status(503).render("signin", {
            currentUrl: req.originalUrl,
            redirect: safeRedirect,
            user: null,
            name: null,
            error: "Database is not connected. Please try again once the database is configured.",
        });
    }

    try {
        const cleanEmail = typeof email === 'string' ? email.trim() : '';
        const token = await User.matchPass_genToken(cleanEmail, password);
        return res.cookie('token',token,cookieOptions).redirect(safeRedirect);
        
    } catch (error) {
        console.error("Signin error:", error.message);
        return res.status(401).render("signin",{
            currentUrl: req.originalUrl,
            redirect: safeRedirect,
            user: null,
            name: null,
            error:"Incorrect Email or password",}); 
    }
} );


router.post('/signup', async (req,res)=>{
    const {fullName, nickname, gender, email, password, redirect} = req.body;
    const safeRedirect = getSafeRedirect(redirect);
    const allowedGenders = ['Male', 'Female', 'Other'];
    const profileImageURL = '/images/default.png';

    if (mongoose.connection.readyState !== 1) {
        return res.status(503).render("signup", {
            currentUrl: req.originalUrl,
            redirect: safeRedirect,
            user: null,
            name: null,
            error: "Database is not connected. Please try again once the database is configured.",
        });
    }

    if (!fullName || !nickname || !gender || !allowedGenders.includes(gender) || !email || !password) {
        return res.status(400).render("signup", {
            currentUrl: req.originalUrl,
            redirect: safeRedirect,
            user: null,
            name: null,
            error: "Please fill in all required fields, including nickname and gender.",
        });
    }

    try {
        const cleanEmail = email.trim();
        await User.create({
            profileImageURL,
            fullName: fullName.trim(),
            nickname: nickname.trim(),
            gender,
            email: cleanEmail,
            password, 
        });
        const token = await User.matchPass_genToken(cleanEmail, password);
        return res.cookie('token',token,cookieOptions).redirect(safeRedirect);
    } catch (error) {
        console.error("Signup error:", error.message);
        return res.status(400).render("signup", {
            currentUrl: req.originalUrl,
            redirect: safeRedirect,
            user: null,
            name: null,
            error: error.code === 11000 ? "An account with this email already exists." : "Unable to create account. Please try again.",
        });
    }
});

router.get("/", async (req, res) => {
    if (!req.user) {
      return res.render("/", { user: null });
    }
    const user = await User.findById(req.user._id).select("email");
  
    return res.render("/", { user });
  });
router.get("/logout",(req,res)=>{
    res.clearCookie("token", cookieOptions).redirect("/user/signin");
})


module.exports = router;