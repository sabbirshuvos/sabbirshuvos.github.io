-- Money in whole Bangladeshi taka. Local shop dates use ISO 8601 (Dhaka).
CREATE TABLE shop_lock (id INT PRIMARY KEY);
INSERT INTO shop_lock VALUES (1);
CREATE TABLE accounts (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(75) NOT NULL, email VARCHAR(160) NOT NULL UNIQUE,
 passhash VARCHAR(100) NOT NULL, role VARCHAR(20) NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE,
 generation INT NOT NULL DEFAULT 0, must_change BOOLEAN NOT NULL DEFAULT FALSE,
 last_seen BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE vehicles (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, owner_id BIGINT NOT NULL REFERENCES accounts(id),
 model VARCHAR(65) NOT NULL, model_year INT NOT NULL, kind VARCHAR(12) NOT NULL, plate VARCHAR(30) NOT NULL,
 km INT NOT NULL, due_km INT NOT NULL, due_date CHAR(10) NOT NULL, UNIQUE(owner_id,plate)
);
CREATE TABLE services (
 id INT PRIMARY KEY, title VARCHAR(70) NOT NULL, description VARCHAR(180) NOT NULL,
 car INT NOT NULL, bike INT NOT NULL, minutes INT NOT NULL
);
INSERT INTO services VALUES
 (1,'Routine service','Oil change, filters and a fluid-level check.',2500,850,60),
 (2,'Brake inspection','Pads, discs and brake response.',1200,500,45),
 (3,'Wheel care','Tyre wear, balance and alignment.',1800,650,60),
 (4,'Diagnostics','Warning lights, engine and electrical faults.',1500,700,45),
 (5,'Battery check','Battery health, terminals and charging.',600,300,30),
 (6,'Detailing','Deep clean, exterior wash and polish.',3200,900,120),
 (7,'Cooling system','Coolant level, radiator and leakage check.',1400,600,60),
 (8,'Full inspection','A comprehensive pre-trip vehicle check.',3500,1250,90);
CREATE TABLE stock (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(60) NOT NULL UNIQUE, units INT NOT NULL,
 reorder_at INT NOT NULL, cost INT NOT NULL, price INT NOT NULL
);
CREATE TABLE coupons (code VARCHAR(22) PRIMARY KEY, pct INT NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE);
CREATE TABLE jobs (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, vehicle_id BIGINT NOT NULL, service_id INT NOT NULL,
 mechanic_id BIGINT, day_slot CHAR(10) NOT NULL, arrival CHAR(5) NOT NULL, status VARCHAR(18) NOT NULL,
 concern VARCHAR(500) NOT NULL, report VARCHAR(650), work_note VARCHAR(500), qc_note VARCHAR(500),
 base_fee INT NOT NULL, labour INT NOT NULL, pct INT NOT NULL, coupon VARCHAR(22),
 total INT NOT NULL, paid_on CHAR(10), method VARCHAR(30), version INT NOT NULL DEFAULT 0,
 rating INT, review VARCHAR(400), start_km INT NOT NULL,
 FOREIGN KEY(vehicle_id) REFERENCES vehicles(id), FOREIGN KEY(service_id) REFERENCES services(id),
 FOREIGN KEY(mechanic_id) REFERENCES accounts(id)
);
CREATE INDEX idx_slot ON jobs(day_slot,arrival,status);
CREATE TABLE parts (
 job_id BIGINT NOT NULL, stock_id BIGINT NOT NULL, qty INT NOT NULL, price INT NOT NULL, cost INT NOT NULL,
 PRIMARY KEY(job_id,stock_id), FOREIGN KEY(job_id) REFERENCES jobs(id), FOREIGN KEY(stock_id) REFERENCES stock(id)
);
CREATE TABLE photos (
 job_id BIGINT NOT NULL, stage VARCHAR(8) NOT NULL, photo MEDIUMBLOB NOT NULL, PRIMARY KEY(job_id,stage),
 FOREIGN KEY(job_id) REFERENCES jobs(id)
);
CREATE TABLE events (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, actor BIGINT NOT NULL, job_id BIGINT, action VARCHAR(280) NOT NULL,
 stamp VARCHAR(20) NOT NULL, FOREIGN KEY(actor) REFERENCES accounts(id), FOREIGN KEY(job_id) REFERENCES jobs(id)
);
CREATE TABLE shifts (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL, started VARCHAR(20) NOT NULL, ended VARCHAR(20),
 FOREIGN KEY(user_id) REFERENCES accounts(id)
);
CREATE TABLE ledger (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, kind VARCHAR(20) NOT NULL, employee BIGINT,
 amount INT NOT NULL, note VARCHAR(130) NOT NULL, paid_on CHAR(10) NOT NULL,
 FOREIGN KEY(employee) REFERENCES accounts(id)
);
CREATE TABLE tickets (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, owner_id BIGINT NOT NULL, issue VARCHAR(500) NOT NULL, reply VARCHAR(500),
 stamp VARCHAR(20) NOT NULL, FOREIGN KEY(owner_id) REFERENCES accounts(id)
);
