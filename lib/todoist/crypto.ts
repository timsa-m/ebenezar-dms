import crypto from 'crypto';

/**
 * AES-256-GCM encryption/decryption helper for secure credential storage at rest.
 * Uses TODOIST_ENCRYPTION_KEY or a SHA-256 derived key from server secrets.
 */

function getEncryptionKey(): Buffer {
  const secret = process.env.TODOIST_ENCRYPTION_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXTAUTH_SECRET ||
    'ebenezar-dealership-todoist-secure-salt-2026';
  
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Output format: iv:authTag:encryptedHex
 */
export function encryptCredential(plaintext: string): string {
  if (!plaintext) return '';
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Decrypt a ciphertext string produced by encryptCredential.
 */
export function decryptCredential(ciphertext: string): string {
  if (!ciphertext) return '';
  const parts = ciphertext.split(':');
  if (parts.length !== 3) {
    // If not encrypted in standard format (e.g. legacy plain token in development), fallback safely
    return ciphertext;
  }

  const [ivHex, authTagHex, encryptedHex] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Generates a cryptographically secure random state string for OAuth 2.0 flow.
 */
export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Verifies HMAC-SHA256 signature for incoming Todoist webhooks.
 * Header: X-Todoist-Hmac-SHA256
 */
export function verifyTodoistWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  clientSecret: string
): boolean {
  if (!signatureHeader || !clientSecret || !rawBody) return false;
  try {
    const computedHash = crypto
      .createHmac('sha256', clientSecret)
      .update(rawBody, 'utf8')
      .digest('base64');

    return crypto.timingSafeEqual(
      Buffer.from(signatureHeader),
      Buffer.from(computedHash)
    );
  } catch (err) {
    console.error('[Todoist Crypto] Webhook signature verification error:', err);
    return false;
  }
}
