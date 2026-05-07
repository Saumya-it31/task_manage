const { User } = require('../config/db');

// Search users by email (for adding to projects)
const searchUsers = async (req, res) => {
  const { email } = req.query;
  if (!email) return res.status(400).json({ error: 'Email query required' });

  try {
    const users = await User.find({
      email: { $regex: email, $options: 'i' },
      _id: { $ne: req.user.id }
    })
      .select('id name email role')
      .limit(10);

    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all users (admin only)
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select('id name email role created_at')
      .sort({ created_at: -1 });

    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { searchUsers, getAllUsers };
