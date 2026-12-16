const requiredEnv = [
  'MPESA_CONSUMER_KEY',
  'MPESA_CONSUMER_SECRET',
  'MPESA_SHORTCODE',
  'MPESA_PASSKEY',
  'MPESA_CALLBACK_URL',
];

function getDarajaConfig() {
  const missing = requiredEnv.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`M-Pesa is not configured. Add these server environment values: ${missing.join(', ')}.`);
  }

  const environment = process.env.MPESA_ENV || 'sandbox';
  if (!['sandbox', 'production'].includes(environment)) {
    throw new Error('MPESA_ENV must be either "sandbox" or "production".');
  }
  let callback;
  try {
    callback = new URL(process.env.MPESA_CALLBACK_URL);
  } catch {
    throw new Error('MPESA_CALLBACK_URL must be a valid public HTTPS URL.');
  }
  if (callback.protocol !== 'https:') {
    throw new Error('MPESA_CALLBACK_URL must use HTTPS so Daraja can reach it.');
  }

  return {
    baseUrl: environment === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke',
    shortCode: process.env.MPESA_SHORTCODE,
    passkey: process.env.MPESA_PASSKEY,
    callbackUrl: callback.toString(),
    transactionType: process.env.MPESA_TRANSACTION_TYPE || 'CustomerPayBillOnline',
  };
}

function darajaTimestamp() {
  const values = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date()).reduce((parts, part) => {
    if (part.type !== 'literal') parts[part.type] = part.value;
    return parts;
  }, {});

  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
}

async function readDarajaResponse(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body.errorMessage || body.error || body.ResponseDescription || `Daraja returned HTTP ${response.status}.`;
    throw new Error(message);
  }
  return body;
}

async function getAccessToken(baseUrl) {
  const credentials = Buffer.from(`${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`).toString('base64');
  const response = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${credentials}` },
    signal: AbortSignal.timeout(15000),
  });
  const body = await readDarajaResponse(response);

  if (!body.access_token) throw new Error('Daraja did not return an access token. Check the app credentials and environment.');
  return body.access_token;
}

export async function initiateSTKPush({ phoneNumber, amount, accountReference, transactionDesc }) {
  const config = getDarajaConfig();
  const token = await getAccessToken(config.baseUrl);
  const timestamp = darajaTimestamp();
  const password = Buffer.from(`${config.shortCode}${config.passkey}${timestamp}`).toString('base64');
  const response = await fetch(`${config.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      BusinessShortCode: config.shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: config.transactionType,
      Amount: amount,
      PartyA: phoneNumber,
      PartyB: config.shortCode,
      PhoneNumber: phoneNumber,
      CallBackURL: config.callbackUrl,
      AccountReference: String(accountReference).slice(0, 12),
      TransactionDesc: String(transactionDesc).slice(0, 13),
    }),
  });
  const body = await readDarajaResponse(response);

  if (String(body.ResponseCode) !== '0' || !body.CheckoutRequestID || !body.MerchantRequestID) {
    throw new Error(body.ResponseDescription || body.errorMessage || 'Daraja did not accept the STK Push request.');
  }

  return body;
}
