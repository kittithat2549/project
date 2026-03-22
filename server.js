// backend/server.js - ระบบจองห้องพัก
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const { Pool } = require('pg');
const { URL } = require('url');

const app = express();
const PORT = process.env.PORT || 4000;
const multer = require('multer');
const path = require('path');

// ตั้งค่า multer สำหรับเก็บไฟล์รูปห้องพัก
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, 'uploads', 'rooms'));
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname); // นามสกุลไฟล์ เช่น .jpg
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e9) + ext;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });
// ===== ตั้งค่าเชื่อม PostgreSQL จาก DATABASE_URL =====
if (!process.env.DATABASE_URL) {
  console.error('ERROR: DATABASE_URL is not defined in .env');
  process.exit(1);
}

const dbUrl = new URL(process.env.DATABASE_URL);

const pool = new Pool({
  user: dbUrl.username,
  password: dbUrl.password,
  host: dbUrl.hostname,
  port: Number(dbUrl.port || 5432),
  database: dbUrl.pathname.replace('/', ''),
  ssl: {
    rejectUnauthorized: false,
  },
});

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ===== ทดสอบ DB =====
app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ ok: true, time: result.rows[0].now });
  } catch (err) {
    console.error('DB Health check error:', err);
    res.status(500).json({ ok: false, error: 'DB Error' });
  }
});

// ============ AUTH: สมัคร / ล็อกอิน / รีเซ็ตรหัสผ่าน ============

// สมัครสมาชิก
app.post('/api/register', async (req, res) => {
  const { username, email, password } = req.body;
  try {
    const hashed = await bcrypt.hash(password, 10);

    const result = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email',
      [username, email.toLowerCase(), hashed]
    );

    res.json({ ok: true, user: result.rows[0] });
  } catch (err) {
    console.error('Register error:', err);
    res.status(400).json({ ok: false, error: 'สมัครไม่สำเร็จ (อาจมีอีเมลหรือชื่อซ้ำ)' });
  }
});

// ล็อกอิน
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ ok: false, error: 'ไม่พบผู้ใช้' });

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ ok: false, error: 'รหัสผ่านไม่ถูกต้อง' });

    res.json({ ok: true, user: { id: user.id, username: user.username, email: user.email } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ ok: false, error: 'มีปัญหาระหว่างล็อกอิน' });
  }
});

// รีเซ็ตรหัสผ่าน
app.post('/api/reset-password', async (req, res) => {
  const { email, newPassword } = req.body;
  try {
    const hashed = await bcrypt.hash(newPassword, 10);
    const result = await pool.query(
      'UPDATE users SET password_hash = $1 WHERE email = $2 RETURNING id',
      [hashed, email.toLowerCase()]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ ok: false, error: 'ไม่พบอีเมลนี้ในระบบ' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ ok: false, error: 'รีเซ็ตรหัสผ่านไม่สำเร็จ' });
  }
});

// ============ ROOMS CRUD: เพิ่ม/แก้/ลบ/ค้น/แสดง ห้องพัก ============

// ดึงรายการห้องพักทั้งหมด + ค้นหาตามประเภทหรือเลขห้อง
app.get('/api/rooms', async (req, res) => {
  const search = (req.query.search || '').toLowerCase();
  try {
    let result;
    if (search) {
      result = await pool.query(
        'SELECT * FROM rooms WHERE LOWER(room_type) LIKE $1 OR LOWER(room_number) LIKE $1 ORDER BY created_at DESC',
        [`%${search}%`]
      );
    } else {
      result = await pool.query('SELECT * FROM rooms ORDER BY created_at DESC');
    }
    res.json({ ok: true, rooms: result.rows });
  } catch (err) {
    console.error('Get rooms error:', err);
    res.status(500).json({ ok: false, error: 'ดึงข้อมูลห้องพักล้มเหลว' });
  }
});

// เพิ่มห้องพัก + รองรับอัปโหลดรูปจากเครื่อง (field: image)
app.post('/api/rooms', upload.single('image'), async (req, res) => {
  try {
    const { room_number, room_type, price_per_night, description } = req.body;

    let image_url = null;
    if (req.file) {
      image_url = `/uploads/rooms/${req.file.filename}`;
    }

    const result = await pool.query(
      'INSERT INTO rooms (room_number, room_type, price_per_night, image_url, description) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [room_number, room_type, price_per_night, image_url, description]
    );

    res.json({ ok: true, room: result.rows[0] });
  } catch (err) {
    console.error('Create room error:', err);
    res.status(400).json({ ok: false, error: 'เพิ่มห้องพักล้มเหลว' });
  }
});

// แก้ไขห้องพัก + เปลี่ยนรูปได้ถ้าอัปโหลดใหม่
app.put('/api/rooms/:id', upload.single('image'), async (req, res) => {
  const { id } = req.params;
  const { room_number, room_type, price_per_night, description } = req.body;

  try {
    // ข้อมูลเก่า
    const existing = await pool.query('SELECT * FROM rooms WHERE id = $1', [id]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ ok: false, error: 'ไม่พบห้องพัก' });
    }

    let image_url = existing.rows[0].image_url;
    if (req.file) {
      image_url = `/uploads/rooms/${req.file.filename}`;
    }

    const result = await pool.query(
      'UPDATE rooms SET room_number=$1, room_type=$2, price_per_night=$3, image_url=$4, description=$5 WHERE id=$6 RETURNING *',
      [room_number, room_type, price_per_night, image_url, description, id]
    );

    res.json({ ok: true, room: result.rows[0] });
  } catch (err) {
    console.error('Update room error:', err);
    res.status(400).json({ ok: false, error: 'แก้ไขห้องพักล้มเหลว' });
  }
});

// ลบห้องพัก
app.delete('/api/rooms/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM rooms WHERE id=$1', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ ok: false, error: 'ไม่พบห้องพัก' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete room error:', err);
    res.status(400).json({ ok: false, error: 'ลบห้องพักล้มเหลว' });
  }
});

// ============ BOOKINGS: จองห้อง + ชำระเงิน (จำลอง) ============

// สร้างการจอง (หลังจากผู้ใช้เลือกห้อง + วันที่ + วิธีชำระเงิน)
app.post('/api/bookings', async (req, res) => {
  const {
    user_id,
    room_id,
    check_in_date,
    check_out_date,
    total_price,
    payment_method,
  } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO bookings (user_id, room_id, check_in_date, check_out_date, total_price, payment_method, payment_status)
       VALUES ($1, $2, $3, $4, $5, $6, 'paid')
       RETURNING *`,
      [user_id, room_id, check_in_date, check_out_date, total_price, payment_method]
    );
    res.json({ ok: true, booking: result.rows[0] });
  } catch (err) {
    console.error('Create booking error:', err);
    res.status(400).json({ ok: false, error: 'สร้างการจองล้มเหลว' });
  }
});

// ดูการจองของผู้ใช้คนหนึ่ง
app.get('/api/bookings', async (req, res) => {
  const userId = req.query.user_id;
  try {
    const result = await pool.query(
      `SELECT b.*, r.room_number, r.room_type
       FROM bookings b
       JOIN rooms r ON b.room_id = r.id
       WHERE ($1::int IS NULL OR b.user_id = $1)
       ORDER BY b.created_at DESC`,
      [userId || null]
    );
    res.json({ ok: true, bookings: result.rows });
  } catch (err) {
    console.error('Get bookings error:', err);
    res.status(500).json({ ok: false, error: 'ดึงข้อมูลการจองล้มเหลว' });
  }
});

// ===== Start server =====
app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});