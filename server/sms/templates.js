const templates = {
  paymentReceived: ({ amount, phone, mpesaReceipt }) =>
    `PayLink: KES ${Number(amount).toLocaleString("en-KE")} received from ${phone}. M-Pesa receipt ${mpesaReceipt}.`,
};

export function buildSMS(type, data) {
  const template = templates[type];
  if (!template) throw new Error(`Unknown SMS template: ${type}`);
  return template(data);
}
