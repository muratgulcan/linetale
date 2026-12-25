const { findProduct, lowerStock } = require('./stock');
const { charge } = require('./payment');

const orders = [];

function createOrder(request) {
  const { customerId, productCode, quantity } = request;

  if (!customerId) {
    throw new Error('Customer is required.');
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error('Quantity must be at least 1.');
  }

  const product = findProduct(productCode);
  if (!product) {
    throw new Error(`Product ${productCode} was not found.`);
  }
  if (product.stock < quantity) {
    throw new Error(`Only ${product.stock} left in stock.`);
  }

  const total = applyDiscount(product.price * quantity, quantity);
  const payment = charge(customerId, total);
  if (!payment.ok) {
    throw new Error(`Payment was declined: ${payment.reason}`);
  }

  lowerStock(productCode, quantity);
  const order = { id: orders.length + 1, customerId, productCode, quantity, total };
  orders.push(order);
  return order;
}

function applyDiscount(amount, quantity) {
  if (quantity >= 10) {
    return amount * 0.9;
  }
  return amount;
}

module.exports = { createOrder };
