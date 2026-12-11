import { randomBytes } from 'node:crypto';

const ID_LENGTH = 10;
const ID_PATTERN = /^[0-9A-Za-z]{10}$/;
const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
/** The largest multiple of 62 below 256: bytes past it are dropped to keep every character equally likely. */
const UNBIASED_LIMIT = 248;

/** A random 10-character base62 id for a shared report. */
export function newReportId(): string {
  let id = '';
  while (id.length < ID_LENGTH) {
    for (const byte of randomBytes(16)) {
      if (byte < UNBIASED_LIMIT && id.length < ID_LENGTH)
        id += BASE62[byte % 62];
    }
  }
  return id;
}

/** True when the string has the shape newReportId produces. */
export function isReportId(id: string): boolean {
  return ID_PATTERN.test(id);
}
