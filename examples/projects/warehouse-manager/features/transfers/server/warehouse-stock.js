const db = require("../../../server/db");

// Takes the pieces from a warehouse and says whether it could. Check and update are one statement:
// two dispatches at the same time cannot take the same pieces.
async function takeFrom(warehouse, productId, pieces) {
  const { rows } = await db.query(
    `UPDATE warehouse_stock SET quantity = quantity - $3
      WHERE warehouse_code = $1 AND product_id = $2 AND quantity - $3 >= min_quantity
      RETURNING quantity`,
    [warehouse, productId, pieces],
  );
  return rows.length === 1;
}

// Puts the pieces into a warehouse, also when it has never had the product.
async function putInto(warehouse, productId, pieces) {
  await db.query(
    `INSERT INTO warehouse_stock (warehouse_code, product_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (warehouse_code, product_id) DO UPDATE SET quantity = warehouse_stock.quantity + excluded.quantity`,
    [warehouse, productId, pieces],
  );
}

// Corrects the pieces of a warehouse after a new count: the difference can be negative, the pieces cannot.
async function correct(warehouse, productId, difference) {
  const { rows } = await db.query(
    `UPDATE warehouse_stock SET quantity = quantity + $3
      WHERE warehouse_code = $1 AND product_id = $2 AND quantity + $3 >= 0
      RETURNING quantity`,
    [warehouse, productId, difference],
  );
  return rows.length === 1;
}

module.exports = { correct, putInto, takeFrom };
