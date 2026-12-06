// Allow only signed-in users (Google sign-in)
export function requireAuth(req, res, next) {
  if (!req.session.tokens || !req.session.user?.email) {
    return res.status(401).json({ error: "Not signed in" });
  }
  next();
}
