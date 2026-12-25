const products = [
  { code: 'PEN', price: 2, stock: 100 },
  { code: 'BAG', price: 45, stock: 3 }
];

function findProduct(code) {
  return products.find(p => p.code === code);
}

function lowerStock(code, quantity) {
  findProduct(code).stock -= quantity;
}

module.exports = { findProduct, lowerStock };
