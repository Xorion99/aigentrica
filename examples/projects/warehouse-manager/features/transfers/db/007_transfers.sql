-- 007: warehouses, stock per warehouse, transfers and their history
CREATE TABLE warehouses (
  code          text PRIMARY KEY,
  name          text NOT NULL,
  open_saturday boolean NOT NULL
);
INSERT INTO warehouses (code, name, open_saturday) VALUES
  ('BO', 'Bologna', true),
  ('MO', 'Modena', true),
  ('PR', 'Parma', false);

CREATE TABLE warehouse_stock (
  warehouse_code text NOT NULL REFERENCES warehouses(code),
  product_id     integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity       integer NOT NULL CHECK (quantity >= 0),
  min_quantity   integer CHECK (min_quantity > 0), -- NULL: the product has no minimum here
  PRIMARY KEY (warehouse_code, product_id)
);

CREATE TABLE transfers (
  id              serial PRIMARY KEY,
  idempotency_key text NOT NULL,
  from_code       text NOT NULL REFERENCES warehouses(code),
  to_code         text NOT NULL REFERENCES warehouses(code),
  kind            text NOT NULL DEFAULT 'goods' CHECK (kind IN ('goods', 'empties')),
  status          text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'dispatched', 'received', 'cancelled')),
  version         integer NOT NULL DEFAULT 1, -- grows with every change of the lines
  approved_by     integer REFERENCES users(id),
  expected_on     date,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (from_code <> to_code)
);
CREATE INDEX transfers_key_idx ON transfers (idempotency_key);

CREATE TABLE transfer_lines (
  transfer_id integer NOT NULL REFERENCES transfers(id),
  product_id  integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity    integer NOT NULL CHECK (quantity > 0),
  missing     integer CHECK (missing BETWEEN 0 AND quantity), -- NULL until the receipt
  PRIMARY KEY (transfer_id, product_id)
);

-- Who did what, and when: the moments of dispatch and receipt are only here.
CREATE TABLE transfer_events (
  id          serial PRIMARY KEY,
  transfer_id integer NOT NULL REFERENCES transfers(id),
  status      text NOT NULL,
  user_id     integer NOT NULL REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX transfer_events_transfer_idx ON transfer_events (transfer_id);
CREATE INDEX transfer_events_received_idx ON transfer_events (created_at) WHERE status = 'received';
