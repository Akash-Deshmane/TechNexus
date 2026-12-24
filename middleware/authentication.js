const { validateToken } = require("../services/authentication");

function checkForAuthenticationCookie(cookieName) {
  return (req, res, next) => {
    const tokenCookieValue = req.cookies[cookieName];
    if (!tokenCookieValue) {
      return next();
    }

    try {
      const userPayload = validateToken(tokenCookieValue);
      req.user = userPayload;
    } catch (error) {
      res.clearCookie(cookieName);
    }

    return next();
  };
}

function requireAuth(req, res, next) {
  if (req.user) {
    return next();
  }

  const isApiRequest = req.originalUrl.startsWith("/api/");
  const acceptsHtml =
    req.headers.accept && req.headers.accept.includes("text/html");

  if (isApiRequest || (!acceptsHtml && req.method !== "GET")) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const returnTo = req.method === "GET" ? req.originalUrl : "/";
  const params = new URLSearchParams({
    message: "Please sign in to continue.",
    redirect: returnTo,
  });
  return res.redirect(`/user/signin?${params.toString()}`);
}

module.exports = {
  checkForAuthenticationCookie,
  requireAuth,
};