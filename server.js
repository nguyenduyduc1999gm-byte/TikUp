const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;
const allowedOrigin = process.env.FRONTEND_ORIGIN || 'https://nguyenduyduc1999gm-byte.github.io';

app.use(cors({ origin: allowedOrigin }));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.get('/', (_req, res) => res.redirect('/TIKTOK.html#dang-ky'));
app.get('/TIKTOK.html', (_req, res) => res.sendFile(path.join(__dirname, 'TIKTOK.html')));
app.get('/index.html', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/admin.html', (_req, res) => res.sendFile(path.join(__dirname, 'admin.html')));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS registrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(80) NOT NULL,
      phone VARCHAR(20) NOT NULL,
      package VARCHAR(120) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/register', async (req, res) => {
  const name = String(req.body.ten || req.body.name || '').trim();
  const phone = String(req.body.sdt || req.body.tel || '').replace(/[\s.\-()]/g, '');
  const packageName = String(req.body.goi || '').trim();

  if (name.length < 2) return res.status(400).json({ error: 'Tên không hợp lệ' });
  if (!/^0[35789]\d{8}$/.test(phone)) return res.status(400).json({ error: 'Số điện thoại không hợp lệ' });
  if (!packageName) return res.status(400).json({ error: 'Thiếu gói quan tâm' });

  try {
    await pool.query(
      'INSERT INTO registrations (name, phone, package) VALUES ($1, $2, $3)',
      [name, phone, packageName]
    );
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Không thể lưu đăng ký' });
  }
});

app.get('/api/registrations', async (req, res) => {
  const adminKey = process.env.ADMIN_LOGIN_KEY || process.env.ADMIN_KEY;
  if (!adminKey || req.get('x-admin-key') !== adminKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const result = await pool.query(
      'SELECT id, name, phone, package, created_at FROM registrations ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Không thể đọc đăng ký' });
  }
});

init()
  .then(() => app.listen(port, () => console.log(`TikUp API listening on port ${port}`)))
  .catch(error => {
    console.error('Database initialization failed:', error);
    process.exit(1);
  });
