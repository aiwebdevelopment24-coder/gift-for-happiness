// Vercel serverless function: non-booking Steadfast key validation.
// Calls Steadfast's get_balance endpoint only — it never creates a
// consignment or books a delivery. The app sends the admin's saved
// Steadfast API Key + Secret Key in the request body; keys are never stored here.

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }
  const body =
    typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const apiKey = String(body.apiKey || '');
  const secretKey = String(body.secretKey || '');
  if (!apiKey || !secretKey)
    return res.json({
      success: false,
      message: 'No Steadfast API keys saved — enter them in Courier Settings first',
    });
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let r: any;
    try {
      r = await fetch('https://portal.packzy.com/api/v1/get_balance', {
        method: 'GET',
        headers: {
          'Api-Key': apiKey,
          'Secret-Key': secretKey,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403)
      return res.json({
        success: false,
        message: 'Steadfast rejected the API keys — check the saved keys',
      });
    const balance =
      (data as any)?.current_balance ?? (data as any)?.balance ?? null;
    if (balance === null || balance === undefined)
      return res.json({
        success: false,
        message: 'Steadfast did not return a balance — keys may be invalid',
      });
    return res.json({
      success: true,
      balance,
      message: `Steadfast keys are valid. Current balance: ${balance}`,
    });
  } catch (e) {
    return res.json({
      success: false,
      message: 'Steadfast API unavailable — try again',
    });
  }
}
