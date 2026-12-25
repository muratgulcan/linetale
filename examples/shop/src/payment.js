const RETRIES = 3;

// The gateway is passed in so the shop can run without a real one.
let gateway = () => ({ ok: true });

function charge(customerId, amount) {
  let result;
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    result = gateway(customerId, amount);
    if (result.ok || !result.temporary) {
      return result;
    }
  }
  return { ok: false, reason: 'the bank did not answer' };
}

module.exports = { charge, useGateway: g => { gateway = g; } };
