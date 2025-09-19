// Gərəkli paketləri import edirik
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const multer = require('multer');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Express app-i yaradırıq
const app = express();
const PORT = process.env.PORT || 5000;

// Middleware-lər
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Multer konfiqurasiyası
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads/'));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// Database qoşulması
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

// Token yoxlama middleware
const authMiddleware = (req, res, next) => {
    const token = req.header('x-auth-token');
    if (!token) return res.status(401).json({ msg: 'Token yoxdur, giriş icazəsi verilmədi' });
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'gizli_soz');
        req.user = decoded.user;
        next();
    } catch (e) {
        res.status(401).json({ msg: 'Token etibarlı deyil' });
    }
};

// --- API ROUTES ---

// === MƏHSUL VƏ KATEQORİYA API-ları ===
app.get('/api/products', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM products ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) { res.status(500).send('Server xətası'); }
});

app.get('/api/products/search', async (req, res) => {
    try {
        const { query } = req.query;
        const result = await pool.query("SELECT * FROM products WHERE title ILIKE $1 ORDER BY id ASC", [`%${query}%`]);
        res.json(result.rows);
    } catch (err) { res.status(500).send('Server xətası'); }
});

app.get('/api/categories', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM categories ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) { res.status(500).send('Server xətası'); }
});

app.post('/api/products', upload.single('image'), async (req, res) => {
    try {
        const { title, price, category_id } = req.body;
        if (!title || !price || !category_id || !req.file) {
            return res.status(400).json({ msg: "Bütün sahələr və şəkil mütləqdir." });
        }
        const img_url = `/uploads/${req.file.filename}`;
        const newProduct = await pool.query(
            "INSERT INTO products (title, price, img_url, category_id) VALUES ($1, $2, $3, $4) RETURNING *",
            [title, price, img_url, category_id]
        );
        res.status(201).json(newProduct.rows[0]);
    } catch (err) { res.status(500).send("Server xətası"); }
});

app.delete('/api/products/:id', async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query('DELETE FROM cart_items WHERE product_id = $1', [id]);
        await client.query('DELETE FROM order_items WHERE product_id = $1', [id]);
        await client.query('DELETE FROM products WHERE id = $1', [id]);
        await client.query('COMMIT');
        res.json({ message: "Məhsul və əlaqəli bütün qeydlər uğurla silindi." });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Məhsulu silərkən xəta:", err.message);
        res.status(500).send("Server xətası");
    } finally {
        client.release();
    }
});

// === AUTH API-ları ===
app.post('/api/auth/register', async (req, res) => {
    const { name, surname, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ msg: 'Zəhmət olmasa bütün sahələri doldurun' });
    try {
        const userExists = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
        if (userExists.rows.length > 0) return res.status(400).json({ msg: 'Bu email artıq mövcuddur' });
        const salt = await bcrypt.genSalt(10);
        const password_hash = await bcrypt.hash(password, salt);
        const newUser = await pool.query("INSERT INTO users (name, surname, email, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, name, email", [name, surname || '', email, password_hash]);
        res.status(201).json({ msg: 'Qeydiyyat uğurlu oldu!', user: newUser.rows[0] });
    } catch (err) { res.status(500).send('Server xətası'); }
});
app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ msg: 'Zəhmət olmasa bütün sahələri doldurun' });
    try {
        const userResult = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
        if (userResult.rows.length === 0) return res.status(400).json({ msg: 'Email və ya şifrə yanlışdır' });
        const user = userResult.rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) return res.status(400).json({ msg: 'Email və ya şifrə yanlışdır' });
        const payload = { user: { id: user.id } };
        jwt.sign(payload, process.env.JWT_SECRET || 'gizli_soz', { expiresIn: 3600 }, (err, token) => {
            if (err) throw err;
            res.json({ token });
        });
    } catch (err) { res.status(500).send('Server xətası'); }
});
app.get('/api/auth/user', authMiddleware, async (req, res) => {
    try {
        const user = await pool.query("SELECT id, name, surname, email FROM users WHERE id = $1", [req.user.id]);
        res.json(user.rows[0]);
    } catch (err) { res.status(500).send('Server xətası'); }
});

// === SİFARİŞ API-ları ===
app.post('/api/orders', authMiddleware, async (req, res) => {
    const { cart } = req.body;
    if (!cart || Object.keys(cart).length === 0) return res.status(400).json({ msg: 'Səbət boşdur' });
    try {
        let totalAmount = Object.values(cart).reduce((sum, item) => sum + item.price * item.qty, 0);
        const newOrder = await pool.query('INSERT INTO orders (user_id, total_amount) VALUES ($1, $2) RETURNING id', [req.user.id, totalAmount]);
        const orderId = newOrder.rows[0].id;
        for (const item of Object.values(cart)) {
            await pool.query('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ($1, $2, $3, $4)', [orderId, item.id, item.qty, item.price]);
        }
        res.status(201).json({ msg: 'Sifariş uğurla yaradıldı!', orderId });
    } catch (err) { res.status(500).send('Server xətası'); }
});
app.get('/api/orders', authMiddleware, async (req, res) => {
    try {
        const orders = await pool.query(`SELECT o.id AS order_id, o.total_amount, o.order_date, json_agg(json_build_object('title', p.title, 'img_url', p.img_url, 'quantity', oi.quantity, 'price', oi.price)) AS items FROM orders o JOIN order_items oi ON o.id = oi.order_id JOIN products p ON oi.product_id = p.id WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.order_date DESC`, [req.user.id]);
        res.json(orders.rows);
    } catch (err) { res.status(500).send('Server xətası'); }
});

// === SƏBƏT (CART) API-ları ===
app.get('/api/cart', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`SELECT ci.product_id AS id, ci.quantity AS qty, p.title, p.price, p.img_url FROM cart_items ci JOIN carts c ON ci.cart_id = c.id JOIN products p ON ci.product_id = p.id WHERE c.user_id = $1`, [req.user.id]);
        res.json(result.rows);
    } catch (err) { res.status(500).send('Server xətası'); }
});
app.post('/api/cart', authMiddleware, async (req, res) => {
    const { productId, quantity } = req.body;
    const userId = req.user.id;
    try {
        let cartResult = await pool.query('SELECT id FROM carts WHERE user_id = $1', [userId]);
        let cartId;
        if (cartResult.rows.length === 0) {
            const newCart = await pool.query('INSERT INTO carts (user_id) VALUES ($1) RETURNING id', [userId]);
            cartId = newCart.rows[0].id;
        } else {
            cartId = cartResult.rows[0].id;
        }
        const existingItem = await pool.query('SELECT * FROM cart_items WHERE cart_id = $1 AND product_id = $2', [cartId, productId]);
        if (existingItem.rows.length > 0) {
            if (quantity <= 0) {
                await pool.query('DELETE FROM cart_items WHERE id = $1', [existingItem.rows[0].id]);
            } else {
                await pool.query('UPDATE cart_items SET quantity = $1 WHERE id = $2', [quantity, existingItem.rows[0].id]);
            }
        } else if (quantity > 0) {
            await pool.query('INSERT INTO cart_items (cart_id, product_id, quantity) VALUES ($1, $2, $3)', [cartId, productId, quantity]);
        }
        res.status(200).json({ msg: 'Səbət yeniləndi' });
    } catch (err) { res.status(500).send('Server xətası'); }
});

// Serveri işə salırıq
app.listen(PORT, () => {
    console.log(`Server ${PORT} portunda işə düşdü.`);
});