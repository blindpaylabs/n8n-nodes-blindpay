import { createHmac, timingSafeEqual } from 'crypto';

const TOLERANCE_IN_SECONDS = 5 * 60;

interface SignedRequest {
	secret: string;
	rawBody: string;
	id?: string;
	timestamp?: string;
	signature?: string;
	nowInSeconds?: number;
}

/** Checks that a webhook call came from BlindPay. See https://blindpay.com/docs/learn/webhooks-verification */
export function isValidSignature({
	secret,
	rawBody,
	id,
	timestamp,
	signature,
	nowInSeconds = Math.floor(Date.now() / 1000),
}: SignedRequest): boolean {
	if (!id || !timestamp || !signature) return false;

	const age = Math.abs(nowInSeconds - Number(timestamp));
	if (Number.isNaN(age) || age > TOLERANCE_IN_SECONDS) return false;

	const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
	const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${rawBody}`).digest();

	return signature.split(' ').some((candidate) => {
		const received = Buffer.from(candidate.split(',')[1] ?? '', 'base64');
		return received.length === expected.length && timingSafeEqual(received, expected);
	});
}
