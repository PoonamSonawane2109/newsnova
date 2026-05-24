const express = require('express');
const router  = express.Router();
const db      = require('../db/database');

// ── NOTES ──────────────────────────────
// Get all notes
router.get('/notes', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM notes ORDER BY created_at DESC');
  res.json(rows);
});

// Save a note
router.post('/notes', async (req, res) => {
  const { text, category } = req.body;
  if (!text) return res.status(400).json({ error: 'Text required' });
  const [result] = await db.query(
    'INSERT INTO notes (text, category) VALUES (?, ?)',
    [text, category || 'general']
  );
  res.json({ id: result.insertId, text, category });
});

// Delete a note
router.delete('/notes/:id', async (req, res) => {
  await db.query('DELETE FROM notes WHERE id = ?', [req.params.id]);
  res.json({ deleted: true });
});

// ── BOOKMARKS ──────────────────────────
// Get all bookmarks
router.get('/bookmarks', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM bookmarks ORDER BY saved_at DESC');
  res.json(rows);
});

// Save a bookmark
router.post('/bookmarks', async (req, res) => {
  const { title, url, source, category } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });
  const [result] = await db.query(
    'INSERT INTO bookmarks (title, url, source, category) VALUES (?, ?, ?, ?)',
    [title, url, source, category]
  );
  res.json({ id: result.insertId, title, url, source, category });
});

// Delete a bookmark
router.delete('/bookmarks/:id', async (req, res) => {
  await db.query('DELETE FROM bookmarks WHERE id = ?', [req.params.id]);
  res.json({ deleted: true });
});

module.exports = router;