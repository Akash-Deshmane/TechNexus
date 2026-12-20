const { Router } = require("express");
const Post = require('../models/post');
const User = require("../models/user");
const Thread = require("../models/thread");
const upload = require('../services/multerConfig');
const { requireAuth } = require('../middleware/authentication');
const axios = require('axios');
const dotenv = require('dotenv');
dotenv.config()



async function getSummary(text) {
  try {
    const response = await axios.post(
      'https://api-inference.huggingface.co/models/facebook/bart-large-cnn',
      { inputs: text },
      {
        headers: {
          Authorization: `Bearer ${process.env.HF_API_TOKEN}`,
        },
      }
    );

    return response.data[0]?.summary_text || "No summary available.";
  } catch (error) {
    console.error("Hugging Face summarization error:", error.message);
    return "Summary could not be generated.";
  }
}

const router = Router();

router.get('/add-new', requireAuth, async (req, res) => {
  const Name = await User.findById(req.user._id).select("fullName");
  if (!Name) {
    return res.clearCookie("token").redirect("/user/signin");
  }

  return res.render('addPost', {
    name: Name.fullName,
    user: req.user,
  });
});

router.get('/edit/:id', requireAuth, async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    return res.clearCookie("token").redirect("/user/signin");
  }
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).send('Post not found');
    }
    if (post.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).send('Not authorized to edit this post');
    }
    res.render('editPost', {
      post,
      name: user.fullName,
      user: req.user,
    });
  } catch (error) {
    res.status(500).send('Server Error');
  }
});

router.post('/edit/:id', requireAuth, async (req, res) => {
  const { title, body } = req.body;
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).send('Post not found');
    }
    if (post.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).send('Not authorized to edit this post');
    }
    await Post.findByIdAndUpdate(req.params.id, { title, body });
    return res.redirect('/');
  } catch (error) {
    return res.status(500).send('Server Error');
  }
});


router.get('/:id', async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).populate('createdBy');
    if (!post) {
      return res.status(404).send('Post not found');
    }

    let name = null;
    let savedIds = [];
    let repostedIds = [];
    if (req.user) {
      const userObj = await User.findById(req.user._id).select("fullName savedPosts repostedPosts");
      if (userObj) {
        name = userObj.fullName;
        savedIds = (userObj.savedPosts || []).map(id => id.toString());
        repostedIds = (userObj.repostedPosts || []).map(id => id.toString());
      }
    }

    const threads = await Thread.find({ postId: req.params.id, parentThreadId: null })
      .populate('createdBy', 'fullName nickname profileImageURL')
      .sort({ createdAt: -1 })
      .lean();

    const allReplies = await Thread.find({ postId: req.params.id, parentThreadId: { $ne: null } })
      .populate('createdBy', 'fullName nickname profileImageURL')
      .sort({ createdAt: 1 })
      .lean();

    threads.forEach(thread => {
      thread.replies = allReplies.filter(reply => reply.parentThreadId.toString() === thread._id.toString());
    });

    const totalComments = threads.length + allReplies.length;

    // 🔥 Get summary using Hugging Face
    const trimmedBody = post.body?.slice(0, 1500) || ""; // limit input size
    const summary = await getSummary(trimmedBody);

    return res.render('post', {
      name,
      user: req.user || null,
      post,
      threads,
      totalComments,
      summary, // 👈 pass the summary to EJS
      savedIds,
      repostedIds,
    });
  } catch (err) {
    console.error("Error rendering post page:", err);
    res.status(500).send("Something went wrong.");
  }
});


router.post('/', requireAuth, upload.fields([
  { name: 'coverImage', maxCount: 1 },
  { name: 'postImages', maxCount: 5 }
]), async (req, res) => {
  try {
    const { title, body, category } = req.body;

    const imageURL = req.files['coverImage'] ? `uploads/${req.files['coverImage'][0].filename}` : null;
    const postImagesURLs = req.files['postImages'] ? req.files['postImages'].map(file => `uploads/${file.filename}`) : [];

    const newPost = await Post.create({
      title,
      body,
      category,
      createdBy: req.user._id,
      imageURL,
      postImage: postImagesURLs
    });

    return res.redirect(`/post/${newPost._id}`);
  } catch (error) {
    console.error(error);
    res.status(500).send("Error creating post");
  }
});

router.post('/save/:id', requireAuth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).select('_id');
    if (!post) {
      return res.status(404).send('Post not found');
    }

    const user = await User.findById(req.user._id).select('savedPosts');
    if (!user) {
      return res.clearCookie('token').redirect('/user/signin');
    }

    const alreadySaved = (user.savedPosts || []).some(
      id => id.toString() === post._id.toString()
    );

    if (alreadySaved) {
      await User.findByIdAndUpdate(req.user._id, { $pull: { savedPosts: post._id } });
    } else {
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { savedPosts: post._id } });
    }

    const backUrl = req.get('Referer');
    if (backUrl) {
      try {
        const parsed = new URL(backUrl);
        return res.redirect(parsed.pathname + parsed.search);
      } catch (e) {}
    }
    return res.redirect(`/post/${post._id}`);
  } catch (error) {
    console.error('Error saving post:', error);
    return res.status(500).send('Error saving post');
  }
});

router.post('/repost/:id', requireAuth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).select('_id');
    if (!post) {
      return res.status(404).send('Post not found');
    }

    const user = await User.findById(req.user._id).select('repostedPosts');
    if (!user) {
      return res.clearCookie('token').redirect('/user/signin');
    }

    const alreadyReposted = (user.repostedPosts || []).some(
      id => id.toString() === post._id.toString()
    );

    if (alreadyReposted) {
      await User.findByIdAndUpdate(req.user._id, { $pull: { repostedPosts: post._id } });
    } else {
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { repostedPosts: post._id } });
    }

    const backUrl = req.get('Referer');
    if (backUrl) {
      try {
        const parsed = new URL(backUrl);
        return res.redirect(parsed.pathname + parsed.search);
      } catch (e) {}
    }
    return res.redirect(`/post/${post._id}`);
  } catch (error) {
    console.error('Error reposting post:', error);
    return res.status(500).send('Error reposting post');
  }
});

router.post('/comment/:postId', requireAuth, async (req, res) => {
  const { content, parentThreadId } = req.body;

  try {
    const newThread = new Thread({
      content,
      postId: req.params.postId,
      createdBy: req.user._id,
      parentThreadId: parentThreadId || null,
    });

    await newThread.save();
    return res.redirect(`/post/${req.params.postId}#discussion`);
  } catch (error) {
    console.error(error);
    return res.status(500).send('Error creating comment/reply');
  }
});

router.post('/comment/edit/:commentId', requireAuth, async (req, res) => {
  try {
    const trimmedContent = typeof req.body.content === 'string' ? req.body.content.trim() : '';
    const comment = await Thread.findById(req.params.commentId);
    if (!comment) {
      return res.status(404).send('Comment not found');
    }
    if (comment.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).send('Not authorized to edit this comment');
    }
    if (!trimmedContent) {
      return res.status(400).send('Comment content cannot be empty');
    }

    comment.content = trimmedContent;
    await comment.save();

    const backUrl = req.get('Referer');
    if (backUrl) {
      try {
        const parsed = new URL(backUrl);
        const hash = parsed.pathname.startsWith('/post/') ? '#discussion' : '';
        return res.redirect(`${parsed.pathname}${parsed.search}${hash}`);
      } catch (e) {}
    }
    return res.redirect(`/post/${comment.postId}#discussion`);
  } catch (error) {
    console.error('Error editing comment:', error);
    return res.status(500).send('Error editing comment');
  }
});

router.post('/comment/delete/:commentId', requireAuth, async (req, res) => {
  try {
    const comment = await Thread.findById(req.params.commentId);
    if (!comment) {
      return res.status(404).send('Comment not found');
    }
    if (comment.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).send('Not authorized to delete this comment');
    }

    await Thread.deleteMany({ parentThreadId: comment._id });
    await Thread.findByIdAndDelete(comment._id);

    const backUrl = req.get('Referer');
    if (backUrl) {
      try {
        const parsed = new URL(backUrl);
        const hash = parsed.pathname.startsWith('/post/') ? '#discussion' : '';
        return res.redirect(`${parsed.pathname}${parsed.search}${hash}`);
      } catch (e) {}
    }
    return res.redirect(`/post/${comment.postId}#discussion`);
  } catch (error) {
    console.error('Error deleting comment:', error);
    return res.status(500).send('Error deleting comment');
  }
});

module.exports = router;
