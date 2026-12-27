import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(): number {
  const portEqArg = process.argv.find((arg) => arg.startsWith('--port='));
  if (portEqArg) {
    const parsed = Number(portEqArg.split('=')[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const portArgIdx = process.argv.indexOf('--port');
  if (portArgIdx !== -1 && process.argv[portArgIdx + 1]) {
    const parsed = Number(process.argv[portArgIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  if (Number.isFinite(envPort) && envPort > 0 && envPort !== nginxPort) {
    return envPort;
  }
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT);
  if (Number.isFinite(defaultAppPort) && defaultAppPort > 0) {
    return defaultAppPort;
  }
  return 3000;
}

const app = express();
const PORT = resolvePort();

// Increase payload limit for base64 images
app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true, limit: '30mb' }));

// Health check endpoint for Cloud Run readiness/liveness
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

// ============================================================================
// Public COA QR Verification Registry (Strictly Sanitized Metadata Only)
// ============================================================================
const DATA_DIR = path.resolve(__dirname, '.data');
const COA_VERIFICATIONS_FILE = path.resolve(DATA_DIR, 'coa_verifications.json');
const COA_TOKEN_PATTERN = /^[a-zA-Z0-9_-]{16,128}$/;
const ALLOWED_COA_STATUSES = new Set([
  'Draft',
  'Awaiting Approval',
  'Ready to Issue',
  'Issued',
  'Amended',
  'Reissued',
  'Cancelled',
]);

interface StoredPublicCoaVerification {
  certificateNo: string;
  organizationName: string;
  laboratoryName: string;
  sampleReference: string;
  sampleType: string;
  issueDate: string;
  status: string;
  version: number;
  isValid: boolean;
  validityNote: string;
  previousCertificateNo?: string;
  supersededByCertificateNo?: string;
  verifiedAt: string;
}

function hashCoaToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

function sanitizeStringField(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function readCoaVerificationStore(): Record<string, StoredPublicCoaVerification> {
  try {
    if (!COA_VERIFICATIONS_FILE.startsWith(DATA_DIR + path.sep)) {
      return {};
    }
    if (!fs.existsSync(COA_VERIFICATIONS_FILE)) {
      return {};
    }
    const raw = fs.readFileSync(COA_VERIFICATIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, StoredPublicCoaVerification>)
      : {};
  } catch {
    return {};
  }
}

function writeCoaVerificationStore(store: Record<string, StoredPublicCoaVerification>): void {
  if (!COA_VERIFICATIONS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid verification storage path');
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.resolve(DATA_DIR, `.coa_verifications.${process.pid}.${Date.now()}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary storage path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, COA_VERIFICATIONS_FILE);
}

function sanitizePublicCoaPayload(raw: unknown): StoredPublicCoaVerification | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const certificateNo = sanitizeStringField(obj.certificateNo, 100);
  const organizationName = sanitizeStringField(obj.organizationName, 160);
  const laboratoryName = sanitizeStringField(obj.laboratoryName, 160);
  const sampleReference = sanitizeStringField(obj.sampleReference, 120);
  const sampleType = sanitizeStringField(obj.sampleType, 80);
  const issueDate = sanitizeStringField(obj.issueDate, 32);
  const status = sanitizeStringField(obj.status, 32);
  const validityNote = sanitizeStringField(obj.validityNote, 400);
  const versionNum = Number(obj.version);

  if (
    !certificateNo ||
    !organizationName ||
    !sampleReference ||
    !ALLOWED_COA_STATUSES.has(status) ||
    !Number.isInteger(versionNum) ||
    versionNum < 1 ||
    versionNum > 1000
  ) {
    return null;
  }

  const sanitized: StoredPublicCoaVerification = {
    certificateNo,
    organizationName,
    laboratoryName: laboratoryName || organizationName,
    sampleReference,
    sampleType: sampleType || '-',
    issueDate: issueDate || '-',
    status,
    version: versionNum,
    isValid: Boolean(obj.isValid) && (status === 'Issued' || status === 'Amended' || status === 'Reissued'),
    validityNote: validityNote || 'Certificate status retrieved from registry.',
    verifiedAt: new Date().toISOString(),
  };

  const prevNo = sanitizeStringField(obj.previousCertificateNo, 100);
  if (prevNo) sanitized.previousCertificateNo = prevNo;

  const supersededByNo = sanitizeStringField(obj.supersededByCertificateNo, 100);
  if (supersededByNo) {
    sanitized.supersededByCertificateNo = supersededByNo;
    sanitized.isValid = false;
  }

  return sanitized;
}

app.post('/api/coa/register-public-verification', (req: Request, res: Response) => {
  try {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!COA_TOKEN_PATTERN.test(token)) {
      return res.status(400).json({ error: 'Invalid verification token format' });
    }

    const sanitized = sanitizePublicCoaPayload(req.body?.payload);
    if (!sanitized) {
      return res.status(400).json({ error: 'Invalid public verification payload' });
    }

    const tokenHash = hashCoaToken(token);
    const store = readCoaVerificationStore();
    store[tokenHash] = sanitized;
    writeCoaVerificationStore(store);

    return res.status(200).json({
      success: true,
      certificateNo: sanitized.certificateNo,
      status: sanitized.status,
      updatedAt: sanitized.verifiedAt,
    });
  } catch (err) {
    console.error('[WorkHub] COA public verification registration error:', err);
    return res.status(500).json({ error: 'Failed to register public verification metadata' });
  }
});

app.get('/api/public/verify-coa/:token', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const rawToken = typeof req.params.token === 'string' ? req.params.token.trim() : '';
  if (!COA_TOKEN_PATTERN.test(rawToken)) {
    return res.status(400).json({ verified: false, error: 'Invalid verification code format' });
  }

  const tokenHash = hashCoaToken(rawToken);
  const store = readCoaVerificationStore();
  const entry = store[tokenHash];

  if (!entry) {
    return res.status(404).json({ verified: false, error: 'Certificate not found' });
  }

  return res.status(200).json({
    verified: true,
    payload: {
      certificateNo: entry.certificateNo,
      organizationName: entry.organizationName,
      laboratoryName: entry.laboratoryName,
      sampleReference: entry.sampleReference,
      sampleType: entry.sampleType,
      issueDate: entry.issueDate,
      status: entry.status,
      version: entry.version,
      isValid: entry.isValid,
      validityNote: entry.validityNote,
      previousCertificateNo: entry.previousCertificateNo,
      supersededByCertificateNo: entry.supersededByCertificateNo,
      verifiedAt: new Date().toISOString(),
      source: 'server',
    },
  });
});

// Lazy-safe Gemini Client initialization
let aiClient: GoogleGenAI | null = null;
try {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
} catch (err) {
  console.warn('[WorkHub] Gemini client init warning:', err);
}

// Endpoint to extract laboratory & production sampling data from uploaded image (structured per Sampling Point)
app.post('/api/extract-sampling-data', async (req: Request, res: Response) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg', defaultDate, defaultShift } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: 'Image base64 data is required' });
    }

    // Clean base64 string if it contains data prefix
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');

    // If Gemini API is available, use gemini-3.8-flash for vision extraction
    if (aiClient) {
      try {
        const prompt = `Anda adalah seorang Lead Laboratory & Petroleum Operations Chemist di industri Hulu Minyak & Gas Bumi.
Tugas Anda adalah membaca dan menganalisis foto / gambar lembar data (logsheet sampling, papan tulis lab, formulir uji fluida, sertifikat uji, atau tabel parameter operasional).

PENTING:
Terjemahkan dan kelompokkan data HASIL UJI SECARA STRUKTUR PER POINT SAMPLING (bukan per parameter terpisah).
Satu "Point Sampling" adalah satu lokasi atau titik spesifik di mana fluida diambil (contoh: "Well TB-04 Wellhead Header", "Well TB-09", "Separator V-101 Oil Outlet", "Separator V-101 Water Effluent", "Manifold Skid Chemical B", "Export Pumping Trunkline", "PWTP Sump", dll).

Di setiap Point Sampling tersebut, ekstrak SEMUA parameter yang diuji di lokasi tersebut (contoh: Water Cut / BS&W %, Salinitas ppm NaCl, pH, Oil in Water ppm, Dosing Rate Demulsifier, H2S, Tekanan, Temperatur, dll).

Jika ada spesifikasi teknis (minSpec / maxSpec), sertakan dan tentukan statusnya:
- "In Spec": jika nilai memenuhi standar spesifikasi.
- "Out of Spec": jika nilai melebihi batas maksimal atau di bawah batas minimal.
- "Warning": jika mendekati batas ambang kritis.

Format JSON yang harus dihasilkan (Strict JSON Array):
[
  {
    "samplingPoint": "Nama Titik Sampling (e.g. Wellhead TB-04 Header)",
    "wellOrUnit": "Nama Sumur / Unit (e.g. Well TB-04)",
    "sampleDate": "${defaultDate || 'YYYY-MM-DD'}",
    "sampleTime": "HH:mm (atau waktu saat pengujian)",
    "category": "Liquid" | "Chemical" | "Gas" | "WellTest",
    "parameters": [
      {
        "name": "Nama Parameter (e.g. Water Cut (BS&W))",
        "value": 3.2,
        "unit": "%",
        "minSpec": 0,
        "maxSpec": 5.0,
        "status": "In Spec"
      },
      {
        "name": "Salinitas NaCl",
        "value": 18400,
        "unit": "ppm",
        "status": "In Spec"
      }
    ],
    "overallStatus": "In Spec" | "Warning" | "Out of Spec",
    "testedBy": "Nama analis yang tertera di gambar (atau Chemist On Duty)",
    "shift": "${defaultShift || 'Day Shift'}",
    "remarks": "Catatan kondisi fisik sampel atau anomali jika ada"
  }
]

Hanya kembalikan JSON murni tanpa markdown triple backticks.`;

        const imagePart = {
          inlineData: {
            mimeType: mimeType || 'image/jpeg',
            data: cleanBase64,
          },
        };

        const response = await aiClient.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: {
            parts: [imagePart, { text: prompt }],
          },
          config: {
            responseMimeType: 'application/json',
          },
        });

        const rawText = response.text || '[]';
        let parsedData;
        try {
          parsedData = JSON.parse(rawText);
        } catch (e) {
          // Attempt cleanup if wrapped in markdown
          const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
          parsedData = JSON.parse(cleaned);
        }

        return res.json({
          success: true,
          samplingPoints: Array.isArray(parsedData) ? parsedData : [parsedData],
          source: 'gemini-3.8-flash',
        });
      } catch (geminiError: any) {
        console.error('Gemini vision extraction error:', geminiError);
        // Fall back to intelligent rule-based parsing with helpful notice
        const fallbackData = generateFallbackSamplingPoints(defaultDate, defaultShift);
        return res.json({
          success: true,
          samplingPoints: fallbackData,
          source: 'demo-fallback',
          notice: `Model AI merespon: ${geminiError?.message || 'Memuat data template sampling terstruktur per point.'}`,
        });
      }
    } else {
      // No GEMINI_API_KEY provided in environment, provide realistic sample extraction
      const fallbackData = generateFallbackSamplingPoints(defaultDate, defaultShift);
      return res.json({
        success: true,
        samplingPoints: fallbackData,
        source: 'demo-fallback',
        notice: 'API Key belum dikonfigurasi. Menghasilkan ekstraksi simulasi per sampling point.',
      });
    }
  } catch (error: any) {
    console.error('Extraction error:', error);
    res.status(500).json({ error: error?.message || 'Failed to extract sampling data from image' });
  }
});

function generateFallbackSamplingPoints(defaultDate?: string, defaultShift?: string) {
  const date = defaultDate || new Date().toISOString().split('T')[0];
  const shift = defaultShift || 'Day Shift';

  return [
    {
      samplingPoint: 'Wellhead Sampling Valve Header TB-04',
      wellOrUnit: 'Well TB-04',
      sampleDate: date,
      sampleTime: '08:15',
      category: 'Liquid',
      parameters: [
        { name: 'Water Cut (BS&W)', value: 3.2, unit: '%', minSpec: 0, maxSpec: 5.0, status: 'In Spec' },
        { name: 'Salinitas NaCl', value: 18400, unit: 'ppm', status: 'In Spec' },
        { name: 'pH Air Terproduksi', value: 7.2, unit: 'pH', minSpec: 6.5, maxSpec: 8.5, status: 'In Spec' },
        { name: 'Oil in Water (OIW)', value: 38.0, unit: 'ppm', minSpec: 0, maxSpec: 50.0, status: 'In Spec' },
      ],
      overallStatus: 'In Spec',
      testedBy: 'Aplik Sumas Arifin',
      shift,
      remarks: 'Hasil uji centrifuge ASTM D4007 menunjukkan emulsi terpisah bersih, tidak ada rag layer.',
    },
    {
      samplingPoint: 'Manifold Produksi Sumur TB-09',
      wellOrUnit: 'Well TB-09',
      sampleDate: date,
      sampleTime: '08:45',
      category: 'Liquid',
      parameters: [
        { name: 'Water Cut (BS&W)', value: 8.4, unit: '%', minSpec: 0, maxSpec: 5.0, status: 'Out of Spec' },
        { name: 'Salinitas NaCl', value: 24500, unit: 'ppm', status: 'In Spec' },
        { name: 'pH Air Terproduksi', value: 6.8, unit: 'pH', minSpec: 6.5, maxSpec: 8.5, status: 'In Spec' },
      ],
      overallStatus: 'Out of Spec',
      testedBy: 'Aplik Sumas Arifin',
      shift,
      remarks: 'Terbentuk rag layer 1.5 cm di tabung centrifuge, indikasi emulsi ketat (tight emulsion). Memerlukan penyesuaian demulsifier.',
    },
    {
      samplingPoint: 'Separator V-101 Effluent Water Line',
      wellOrUnit: 'V-101 Train-1',
      sampleDate: date,
      sampleTime: '09:30',
      category: 'Liquid',
      parameters: [
        { name: 'Oil in Water (OIW)', value: 42.0, unit: 'ppm', minSpec: 0, maxSpec: 50.0, status: 'In Spec' },
        { name: 'Kandungan H2S Terlarut', value: 2.1, unit: 'ppm', minSpec: 0, maxSpec: 5.0, status: 'In Spec' },
        { name: 'Total Suspended Solid (TSS)', value: 28.0, unit: 'mg/L', minSpec: 0, maxSpec: 50.0, status: 'In Spec' },
      ],
      overallStatus: 'In Spec',
      testedBy: 'Aplik Sumas Arifin',
      shift,
      remarks: 'Kualitas air buangan masih memenuhi baku mutu lingkungan sebelum masuk ke PWTP.',
    },
  ];
}

async function startServer() {
  const distDir = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.join(distDir, 'index.html'));
  const isStartCommand = process.env.npm_lifecycle_event === 'start';
  const useViteDev = !hasDist || (!isStartCommand && process.env.NODE_ENV !== 'production');

  const httpServer = http.createServer(app);

  if (useViteDev) {
    let viteMiddlewares: ((req: http.IncomingMessage, res: http.ServerResponse, next: NextFunction) => void) | null = null;
    let viteInitError: unknown = null;

    const viteReady = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: { server: httpServer },
            hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
          },
          appType: 'spa',
        }),
      )
      .then((vite) => {
        viteMiddlewares = vite.middlewares;
        return vite;
      })
      .catch((err) => {
        viteInitError = err;
        console.error('[WorkHub] Vite initialization error:', err);
        throw err;
      });

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      if (viteInitError) {
        res.status(500).send('Vite server failed to initialize');
        return;
      }
      if (!viteMiddlewares) {
        try {
          await viteReady;
        } catch {
          res.status(500).send('Vite server failed to initialize');
          return;
        }
      }
      if (viteMiddlewares) {
        viteMiddlewares(req, res, next);
      } else {
        next();
      }
    });
  } else {
    // Serve built static files in production
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(PORT, '0.0.0.0', () => {
      httpServer.off('error', reject);
      console.log(`[WorkHub] Server running on http://0.0.0.0:${PORT} (${useViteDev ? 'vite-dev' : 'production-static'})`);
      resolve();
    });
  });
}

startServer().catch((err) => {
  console.error('[WorkHub] Fatal startup error:', err);
  process.exit(1);
});
