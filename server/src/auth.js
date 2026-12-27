const jwt = require('jsonwebtoken');
const { User } = require('./models');

function signToken(user) {
  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: '7d' });
}
async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ message: 'Authentication required' });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select('-password');
    if (!user) return res.status(401).json({ message: 'Invalid token' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}
function adminOnly(req, res, next) {
  if (!req.user || req.user.email !== (process.env.ADMIN_EMAIL || '').toLowerCase()) {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
}
module.exports = { auth, adminOnly, signToken };
