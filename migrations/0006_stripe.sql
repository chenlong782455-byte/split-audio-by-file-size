CREATE TABLE IF NOT EXISTS stripe_orders (
 id TEXT PRIMARY KEY, project TEXT NOT NULL, live INTEGER NOT NULL,
 buyer TEXT NOT NULL, customer TEXT NOT NULL, tier TEXT NOT NULL,
 price TEXT NOT NULL, period TEXT NOT NULL, amount INTEGER NOT NULL, currency TEXT NOT NULL,
 session TEXT UNIQUE, subscription TEXT UNIQUE, intent TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS stripe_buyer ON stripe_orders(project,live,buyer);
CREATE TABLE IF NOT EXISTS stripe_effects (
 event TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES stripe_orders(id),
 effect TEXT NOT NULL, created INTEGER NOT NULL, amount INTEGER NOT NULL,
 intent TEXT, UNIQUE(order_id,effect)
);
