const pool = require('../config/db');

// POST /announcements — HR creates announcement
exports.createAnnouncement = async (req, res) => {
  const { title, message } = req.body;
  if (!title || !message) return res.status(400).json({ message: 'Title and message are required' });

  try {
    const result = await pool.query(
      `INSERT INTO announcements (title, message, created_by, is_active)
       VALUES ($1, $2, $3, true) RETURNING *`,
      [title, message, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to create announcement' });
  }
};

// GET /announcements — all active announcements (all authenticated roles)
exports.getAnnouncements = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT a.*, u.name as created_by_name
      FROM announcements a
      LEFT JOIN users u ON a.created_by = u.id
      WHERE a.is_active = true
      ORDER BY a.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch announcements' });
  }
};

// DELETE /announcements/:id — HR deletes
exports.deleteAnnouncement = async (req, res) => {
  const { id } = req.params;
  try {
    // Soft delete by setting is_active = false
    const result = await pool.query(
      'UPDATE announcements SET is_active = false WHERE id = $1 RETURNING id',
      [id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Announcement not found' });
    res.json({ message: 'Announcement deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete announcement' });
  }
};
