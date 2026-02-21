const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const db = new sqlite3.Database(':memory:'); // En mémoire pour l'exemple

app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Initialisation DB
db.serialize(() => {
    db.run(`CREATE TABLE rides (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        departure TEXT,
        arrival TEXT,
        date TEXT,
        departure_time TEXT,
        arrival_time TEXT,
        price REAL,
        seats INTEGER,
        driver_name TEXT,
        driver_photo TEXT,
        driver_rating REAL,
        is_electric INTEGER,
        car_brand TEXT,
        car_model TEXT,
        preferences TEXT
    )`);

    // US 7: Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pseudo TEXT,
        email TEXT UNIQUE,
        password TEXT,
        credits INTEGER DEFAULT 20,
        role TEXT DEFAULT 'passager',
        is_suspended INTEGER DEFAULT 0
    )`);

    // US 8: Vehicles table
    db.run(`CREATE TABLE IF NOT EXISTS vehicles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        license_plate TEXT,
        registration_date TEXT,
        brand TEXT,
        model TEXT,
        color TEXT,
        seats INTEGER,
        preferences TEXT,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )`);

    // US 6: Bookings
    db.run(`CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ride_id INTEGER,
        user_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(ride_id) REFERENCES rides(id),
        FOREIGN KEY(user_id) REFERENCES users(id)
    )`);

    // US 12: Reviews table
    db.run(`CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ride_id INTEGER,
        author_id INTEGER,
        driver_id INTEGER,
        rating INTEGER,
        comment TEXT,
        status TEXT DEFAULT 'pending',
        FOREIGN KEY(ride_id) REFERENCES rides(id),
        FOREIGN KEY(author_id) REFERENCES users(id),
        FOREIGN KEY(driver_id) REFERENCES users(id)
    )`);

    // US 12: Incidents table
    db.run(`CREATE TABLE IF NOT EXISTS incidents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ride_id INTEGER,
        reporter_id INTEGER,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(ride_id) REFERENCES rides(id),
        FOREIGN KEY(reporter_id) REFERENCES users(id)
    )`);
    
    const stmt = db.prepare("INSERT INTO rides (departure, arrival, date, departure_time, arrival_time, price, seats, driver_name, driver_photo, driver_rating, is_electric, car_brand, car_model, preferences) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    stmt.run('Paris', 'Lyon', '2023-11-15', '08:00', '10:00', 25, 3, 'Jean', 'https://via.placeholder.com/50', 4.5, 1, 'Tesla', 'Model 3', 'Musique acceptée, Pas de fumeur');
    stmt.run('Paris', 'Lyon', '2023-11-16', '09:30', '11:30', 30, 2, 'Marie', 'https://via.placeholder.com/50', 4.8, 0, 'Peugeot', '208', 'Animaux acceptés, Discussion vivement conseillée');
    stmt.run('Marseille', 'Nice', '2023-11-15', '14:00', '15:30', 15, 4, 'Paul', 'https://via.placeholder.com/50', 4.2, 1, 'Renault', 'Zoe', 'Silence demandé');
    stmt.finalize();

    // Création compte Admin (US 13)
    const stmtAdmin = db.prepare("INSERT OR IGNORE INTO users (pseudo, email, password, role, credits) VALUES (?, ?, ?, ?, ?)");
    stmtAdmin.run('Admin', 'admin@ecoride.fr', 'admin123', 'admin', 1000);
    stmtAdmin.finalize();

    // Création compte Employé (pour test)
    const stmtEmp = db.prepare("INSERT OR IGNORE INTO users (pseudo, email, password, role, credits) VALUES (?, ?, ?, ?, ?)");
    stmtEmp.run('Employe', 'employe@ecoride.fr', 'employe123', 'employe', 100);
    stmtEmp.finalize();

    // Mock Incident & Review
    db.run("INSERT INTO incidents (ride_id, reporter_id, description) VALUES (1, 2, 'Le conducteur roulait trop vite.')");
    db.run("INSERT INTO reviews (ride_id, author_id, driver_id, rating, comment, status) VALUES (1, 2, 1, 2, 'Pas terrible', 'pending')");
});

// --- Composants Métier & Accès Données ---

// GET: Récupérer tous les trajets
app.get('/api/rides', (req, res) => {
    db.all("SELECT * FROM rides", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// POST: Créer un trajet
app.post('/api/rides', (req, res) => {
    const { departure, arrival } = req.body;
    if (!departure || !arrival) return res.status(400).json({ error: "Trajet requis" });
    
    // Simplifié pour l'exemple (champs manquants par défaut)
    const stmt = db.prepare("INSERT INTO rides (departure, arrival) VALUES (?, ?)");
    stmt.run(departure, arrival, function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID });
    });
    stmt.finalize();
});

// DELETE: Supprimer un trajet (ou réserver)
app.delete('/api/rides/:id', (req, res) => {
    const id = req.params.id;
    db.run("DELETE FROM rides WHERE id = ?", id, function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Deleted", changes: this.changes });
    });
});

// US 7: Inscription
app.post('/api/register', (req, res) => {
    const { pseudo, email, password } = req.body;
    if (!pseudo || !email || !password) return res.status(400).json({ error: "Tous les champs sont requis" });
    
    const stmt = db.prepare("INSERT INTO users (pseudo, email, password, credits) VALUES (?, ?, ?, 20)");
    stmt.run(pseudo, email, password, function(err) {
        if (err) {
            if (err.message.includes('UNIQUE')) return res.status(400).json({ error: "Email déjà utilisé" });
            return res.status(500).json({ error: err.message });
        }
        res.json({ id: this.lastID, pseudo, email, credits: 20, role: 'passager' });
    });
    stmt.finalize();
});

// Connexion
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.get("SELECT * FROM users WHERE email = ? AND password = ?", [email, password], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row && row.is_suspended) return res.status(403).json({ error: "Compte suspendu. Contactez l'administrateur." });
        if (!row) return res.status(401).json({ error: "Identifiants incorrects" });
        res.json(row);
    });
});

// US 6: Réserver un trajet
app.post('/api/book', (req, res) => {
    const { userId, rideId, price } = req.body;
    
    db.serialize(() => {
        db.run("BEGIN TRANSACTION");

        // Vérifier crédits utilisateur
        db.get("SELECT credits FROM users WHERE id = ?", [userId], (err, user) => {
            if (err || !user || user.credits < price) {
                db.run("ROLLBACK");
                return res.status(400).json({ error: "Crédits insuffisants ou utilisateur introuvable" });
            }

            // Vérifier places disponibles
            db.get("SELECT seats FROM rides WHERE id = ?", [rideId], (err, ride) => {
                if (err || !ride || ride.seats < 1) {
                    db.run("ROLLBACK");
                    return res.status(400).json({ error: "Plus de places disponibles" });
                }

                // Mises à jour
                db.run("UPDATE users SET credits = credits - ? WHERE id = ?", [price, userId]);
                db.run("UPDATE rides SET seats = seats - 1 WHERE id = ?", [rideId]);
                db.run("INSERT INTO bookings (ride_id, user_id) VALUES (?, ?)", [rideId, userId]);

                db.run("COMMIT", () => {
                    res.json({ success: true, newCredits: user.credits - price });
                });
            });
        });
    });
});

// US 8: Mise à jour profil (Devenir chauffeur)
app.post('/api/user/:id/vehicle', (req, res) => {
    const userId = req.params.id;
    const { role, license_plate, registration_date, brand, model, color, seats, preferences } = req.body;

    db.run("UPDATE users SET role = ? WHERE id = ?", [role, userId]);
    // Simplification: on insère le véhicule sans vérifier s'il existe déjà pour cet exercice
    db.run("INSERT INTO vehicles (user_id, license_plate, registration_date, brand, model, color, seats, preferences) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", 
        [userId, license_plate, registration_date, brand, model, color, seats, preferences], 
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

// --- US 12: Espace Employé ---

// GET: Avis en attente
app.get('/api/employee/reviews', (req, res) => {
    db.all("SELECT r.*, u.pseudo as author_name FROM reviews r JOIN users u ON r.author_id = u.id WHERE r.status = 'pending'", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// PUT: Valider/Refuser avis
app.put('/api/employee/reviews/:id', (req, res) => {
    const { status } = req.body; // 'approved' or 'rejected'
    db.run("UPDATE reviews SET status = ? WHERE id = ?", [status, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// GET: Incidents
app.get('/api/employee/incidents', (req, res) => {
    const sql = `
        SELECT i.*, r.date, r.departure, r.arrival, u.pseudo as reporter_name, u.email as reporter_email, d.pseudo as driver_name, d.email as driver_email
        FROM incidents i
        JOIN rides r ON i.ride_id = r.id
        JOIN users u ON i.reporter_id = u.id
        JOIN users d ON r.driver_name = d.pseudo -- Simplification lien driver par nom pour l'exemple
    `;
    // Note: Dans un cas réel, rides devrait avoir driver_id. Ici on fait une jointure approximative ou on suppose que driver_id existe dans rides (ce qui n'est pas le cas dans le schema initial, mais on adapte).
    // Pour l'exercice, on va simplifier la requête sans driver email si la colonne manque.
    db.all("SELECT i.*, r.date, r.departure, r.arrival, u.pseudo as reporter_name, u.email as reporter_email FROM incidents i JOIN rides r ON i.ride_id = r.id JOIN users u ON i.reporter_id = u.id", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// --- US 13: Espace Administrateur ---

// POST: Créer employé
app.post('/api/admin/employees', (req, res) => {
    const { pseudo, email, password } = req.body;
    const stmt = db.prepare("INSERT INTO users (pseudo, email, password, role, credits) VALUES (?, ?, ?, 'employe', 0)");
    stmt.run(pseudo, email, password, function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, id: this.lastID });
    });
    stmt.finalize();
});

// GET: Stats (Graphiques)
app.get('/api/admin/stats', (req, res) => {
    const stats = {};
    
    // Covoiturages par jour (basé sur la date du trajet)
    db.all("SELECT date, COUNT(*) as count FROM rides GROUP BY date", [], (err, ridesRows) => {
        if (err) return res.status(500).json({ error: err.message });
        stats.ridesPerDay = ridesRows;

        // Crédits gagnés par jour (basé sur les réservations)
        // On suppose que le prix du trajet = gain plateforme (ou volume d'affaires)
        db.all("SELECT r.date, SUM(r.price) as total_credits FROM bookings b JOIN rides r ON b.ride_id = r.id GROUP BY r.date", [], (err, creditsRows) => {
            if (err) return res.status(500).json({ error: err.message });
            stats.creditsPerDay = creditsRows;
            
            // Total crédits
            db.get("SELECT SUM(r.price) as total FROM bookings b JOIN rides r ON b.ride_id = r.id", [], (err, totalRow) => {
                stats.totalCredits = totalRow ? totalRow.total : 0;
                res.json(stats);
            });
        });
    });
});

// PUT: Suspendre compte
app.put('/api/admin/users/:email/suspend', (req, res) => {
    db.run("UPDATE users SET is_suspended = 1 WHERE email = ?", [req.params.email], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, changes: this.changes });
    });
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});