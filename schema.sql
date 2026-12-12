CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, plan TEXT NOT NULL, start_day TEXT NOT NULL, end_day TEXT NOT NULL, time TEXT NOT NULL, delivery TEXT NOT NULL, neighborhood TEXT, price INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','completed')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS booking_dates ON bookings(status,start_day,end_day);
CREATE TABLE IF NOT EXISTS blocks (id TEXT PRIMARY KEY,start_day TEXT NOT NULL,end_day TEXT NOT NULL);
