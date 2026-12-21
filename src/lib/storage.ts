import { put, issueSignedToken, presignUrl } from '@vercel/blob';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export async function uploadPdf(buffer: Buffer, pathname: string) {
  const blob = await put(pathname, buffer, {
    access: 'private',
    contentType: 'application/pdf',
    ttlDays: 1,
  });

  const validUntil = Date.now() + ONE_DAY_MS;
  const signedToken = await issueSignedToken({
    pathname: blob.pathname,
    operations: ['get'],
    validUntil,
  });

  const { presignedUrl } = await presignUrl(signedToken, {
    operation: 'get',
    pathname: blob.pathname,
    access: 'private',
  });

  return { url: presignedUrl, expiresAt: new Date(validUntil).toISOString() };
}
