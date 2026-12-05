import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

function convertBengaliDigits(input: string): string {
  const bn = '০১২৩৪৫৬৭৮৯';
  return String(input || '').replace(/[০-৯]/g, (ch) => {
    const idx = bn.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

function normalizePhoneNumber(raw: unknown): string {
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  const ascii = convertBengaliDigits(String(raw)).replace(/[^\d+]/g, '');
  if (!ascii) return '';
  // Normalize +8801XXXXXXXXX or 8801XXXXXXXXX to 01XXXXXXXXX
  if (/^\+?8801[3-9]\d{8}$/.test(ascii)) {
    return ascii.replace(/^\+?88/, '');
  }
  return ascii;
}

function sanitizeOptionalNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : null;
  }
  const cleaned = convertBengaliDigits(String(raw)).replace(/[^\d.]/g, '');
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : null;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  const body =
    typeof req.body === 'string'
      ? (() => {
          try {
            return JSON.parse(req.body || '{}');
          } catch {
            return {};
          }
        })()
      : req.body || {};

  const pastedText = typeof body?.text === 'string' ? body.text.slice(0, 6000).trim() : '';
  const rawImageBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  const rawImageMime = typeof body?.imageMimeType === 'string' ? body.imageMimeType.trim() : 'image/jpeg';
  const clientApiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';

  const rawEnvKey = String(process.env.GEMINI_API_KEY || '').trim();
  const isPlaceholderEnvKey =
    !rawEnvKey ||
    /^(?:my_gemini_api_key|your[_-]?.*api[_-]?key|placeholder|example|replace[_-]?me|dummy|test[_-]?key)$/i.test(
      rawEnvKey
    );
  const envApiKey = isPlaceholderEnvKey ? '' : rawEnvKey;
  const apiKey = String(clientApiKey || envApiKey || '').trim();
  if (!apiKey) {
    return res.status(400).json({
      success: false,
      code: 'MISSING_API_KEY',
      message: 'Gemini API key is not set. Please add your Gemini API key in Site Settings first.'
    });
  }

  if (!pastedText && !rawImageBase64) {
    return res.status(400).json({
      success: false,
      message: 'Please upload a photo or paste order text first.'
    });
  }

  const allowedMimes = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif'
  ]);
  const mimeType = allowedMimes.has(rawImageMime.toLowerCase()) ? rawImageMime.toLowerCase() : 'image/jpeg';
  const cleanBase64 = rawImageBase64.replace(/^data:[^;]+;base64,/i, '');

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (cleanBase64) {
      parts.push({
        inlineData: {
          mimeType,
          data: cleanBase64
        }
      });
    }

    const instruction = `Extract courier order booking fields from the provided ${
      cleanBase64 && pastedText ? 'image and pasted text' : cleanBase64 ? 'image' : 'pasted text'
    } for a gift / miniature craft shop in Bangladesh ("Gift For Happiness").

STRICT ACCURACY RULES:
- Return ONLY information you can determine with high confidence from the input.
- If any field is missing, unclear, or ambiguous, leave it as "" (empty string) or null (for numbers). NEVER guess or invent customer details, phone numbers, addresses, prices, or item names.
- NEVER estimate or guess any product cost.
- If given a product-only photo with no order text: extract the visible item name(s) ONLY if clearly identifiable (e.g. a miniature bookshelf, gift box, bookmark, decor piece). If you cannot confidently identify the product in the photo, return an empty items array [] rather than guessing a wrong item name. Leave customer fields, prices, and advance empty.
- If given a chat screenshot or pasted Bengali/English/Banglish order message:
  - items: list each ordered product name and numeric quantity (default qty to 1 when a clear item is named without a number; convert Bengali numerals ০-৯ to standard digits).
  - sellingPrice: the total selling price (subtotal for the item(s) excluding delivery if separated, or product price total if mentioned). Return null if no price is mentioned.
  - customerName: customer's full name if clearly stated, else "".
  - customerPhone: Bangladesh mobile number (e.g. 01XXXXXXXXX, converting ০-৯ digits to 0-9) if present, else "".
  - customerAddress: delivery address if clearly stated, else "".
  - deliveryZone: "inside" ONLY if the address is clearly inside Dhaka city (e.g., Mirpur, Dhanmondi, Uttara, Gulshan, Banani, Mohammadpur, Motijheel, Badda, Rampura, Khilgaon, Jatrabari, Dhaka); "outside" ONLY if clearly outside Dhaka (e.g., Chattogram, Sylhet, Rajshahi, Khulna, Cumilla, Gazipur, Narayanganj, Savar, Bogura, Rangpur, Barishal, Mymensingh, etc.); "free" ONLY if free delivery / ফ্রি ডেলিভারি is explicitly stated; otherwise "" (empty string).
  - advancePaid: numeric advance amount ONLY if explicitly mentioned (e.g., advance / অগ্রিম / বিকাশ করা হয়েছে), else null.
  - note: special delivery instruction, gift note, or courier remark ONLY if mentioned, else "".`;

    parts.push({
      text: pastedText
        ? `${instruction}\n\nPasted Order Text:\n"""\n${pastedText}\n"""`
        : instruction
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              description: 'Ordered product items clearly identified from the text or photo.',
              items: {
                type: Type.OBJECT,
                properties: {
                  name: {
                    type: Type.STRING,
                    description: 'Product or item name (empty if unclear).'
                  },
                  qty: {
                    type: Type.INTEGER,
                    description: 'Quantity (at least 1).'
                  }
                }
              }
            },
            sellingPrice: {
              type: Type.NUMBER,
              nullable: true,
              description: 'Total item selling price in BDT if clearly mentioned, otherwise null.'
            },
            customerName: {
              type: Type.STRING,
              description: 'Customer name if clearly present, otherwise empty string.'
            },
            customerPhone: {
              type: Type.STRING,
              description: 'Customer phone number if present, otherwise empty string.'
            },
            customerAddress: {
              type: Type.STRING,
              description: 'Customer delivery address if present, otherwise empty string.'
            },
            deliveryZone: {
              type: Type.STRING,
              description: 'One of "inside", "outside", "free", or "" if unclear.'
            },
            advancePaid: {
              type: Type.NUMBER,
              nullable: true,
              description: 'Advance paid amount in BDT if explicitly mentioned, otherwise null.'
            },
            note: {
              type: Type.STRING,
              description: 'Gift note or parcel instruction if mentioned, otherwise empty string.'
            }
          }
        }
      }
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({
        success: false,
        message: 'Gemini returned an empty response. Please try again or enter the fields manually.'
      });
    }

    let parsed: any = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Could not parse structured fields from Gemini response.');
      }
    }

    const items = Array.isArray(parsed?.items)
      ? parsed.items
          .map((it: any) => ({
            name: typeof it?.name === 'string' ? it.name.trim() : '',
            qty: Math.max(1, sanitizeOptionalNumber(it?.qty) ?? 1)
          }))
          .filter((it: { name: string; qty: number }) => Boolean(it.name))
      : [];

    const rawZone = typeof parsed?.deliveryZone === 'string' ? parsed.deliveryZone.trim().toLowerCase() : '';
    const deliveryZone: 'inside' | 'outside' | 'free' | '' =
      rawZone === 'inside' || rawZone === 'outside' || rawZone === 'free' ? rawZone : '';

    return res.json({
      success: true,
      fields: {
        items,
        sellingPrice: sanitizeOptionalNumber(parsed?.sellingPrice),
        customerName: typeof parsed?.customerName === 'string' ? parsed.customerName.trim() : '',
        customerPhone: normalizePhoneNumber(parsed?.customerPhone),
        customerAddress: typeof parsed?.customerAddress === 'string' ? parsed.customerAddress.trim() : '',
        deliveryZone,
        advancePaid: sanitizeOptionalNumber(parsed?.advancePaid),
        note: typeof parsed?.note === 'string' ? parsed.note.trim() : ''
      }
    });
  } catch (error: any) {
    const rawMsg = String(error?.message || error || 'Gemini request failed');
    const lower = rawMsg.toLowerCase();
    if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('permission_denied')) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_API_KEY',
        message: 'The Gemini API key appears invalid or lacks permission. Please check your key in Site Settings.'
      });
    }
    if (lower.includes('resource_exhausted') || lower.includes('quota')) {
      return res.status(429).json({
        success: false,
        message: 'Gemini API quota exceeded. Please try again shortly or check your API key billing quota.'
      });
    }
    return res.status(502).json({
      success: false,
      message: `AI autofill failed: ${rawMsg}`
    });
  }
}
