import { createHmac } from 'crypto';
import type {
	IDataObject,
	IHookFunctions,
	IHttpRequestOptions,
	IWebhookFunctions,
} from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';
import { BlindPayTrigger, eventOptions } from '../nodes/BlindPay/BlindPayTrigger.node';
import { isValidSignature } from '../nodes/BlindPay/signature';
import contract from './api-contract.json';
import { checkAgainstApi } from './helpers';

const URL = 'https://n8n.example.com/webhook/1';
const SECRET = `whsec_${Buffer.from('a very secret key').toString('base64')}`;
const trigger = new BlindPayTrigger();
const hooks = trigger.webhookMethods.default;

function hookContext(
	state: IDataObject,
	respond: (request: IHttpRequestOptions) => unknown,
	events = ['payout.complete'],
) {
	const requests: IHttpRequestOptions[] = [];
	const context = {
		getWorkflowStaticData: () => state,
		getNodeWebhookUrl: () => URL,
		getNodeParameter: () => events,
		getCredentials: async () => ({ instanceId: 'in_1' }),
		getNode: () => ({
			id: 'n1',
			name: 'BlindPay Trigger',
			type: 'blindPayTrigger',
			typeVersion: 1,
			parameters: {},
		}),
		logger: { warn: () => {} },
		helpers: {
			async httpRequestWithAuthentication(_: string, request: IHttpRequestOptions) {
				checkAgainstApi(request);
				requests.push(request);
				return respond(request);
			},
		},
	} as unknown as IHookFunctions;
	return { context, requests };
}

describe('events', () => {
	it('offers exactly the events of the API', () => {
		const events = contract['POST /webhook-endpoints'].body.properties.events.items.enum;
		expect(eventOptions.map((o) => o.value).sort()).toEqual(['*', ...events].sort());
	});
});

describe('registration', () => {
	const respond = ({ method, url }: IHttpRequestOptions) =>
		url.endsWith('/secret') ? { key: SECRET } : method === 'POST' ? { id: 'we_000000000001' } : [];

	it('registers the URL and keeps the ID and the signing secret', async () => {
		const state: IDataObject = {};
		const { context, requests } = hookContext(state, respond);
		expect(await hooks.create.call(context)).toBe(true);
		expect(requests[0].body).toEqual({ url: URL, events: ['payout.complete'] });
		expect(state).toEqual({ endpointId: 'we_000000000001', secret: SECRET });
	});

	it('sends an empty list for All Events', async () => {
		const { context, requests } = hookContext({}, respond, ['*', 'payin.new']);
		await hooks.create.call(context);
		expect(requests[0].body).toEqual({ url: URL, events: [] });
	});

	it('removes the endpoint again when the secret cannot be read', async () => {
		const state: IDataObject = {};
		const { context, requests } = hookContext(state, (request) => {
			if (request.url.endsWith('/secret')) throw new Error('forbidden');
			return respond(request);
		});
		await expect(hooks.create.call(context)).rejects.toThrow('forbidden');
		expect(requests[requests.length - 1]).toMatchObject({ method: 'DELETE' });
		expect(state).toEqual({});
	});

	it('sees whether its endpoint is still registered for this URL', async () => {
		const state = { endpointId: 'we_000000000001', secret: SECRET };
		const check = async (rows: IDataObject[]) =>
			await hooks.checkExists.call(hookContext(state, () => rows).context);
		expect(await check([{ id: 'we_000000000001', url: URL }])).toBe(true);
		expect(await check([{ id: 'we_000000000001', url: 'https://old.example.com' }])).toBe(false);
		expect(await check([{ id: 'we_000000000002', url: URL }])).toBe(false);
	});

	it('forgets the endpoint only after the API removed it', async () => {
		const state: IDataObject = { endpointId: 'we_000000000001', secret: SECRET };
		const failing = hookContext(state, () => {
			throw new Error('down');
		});
		expect(await hooks.delete.call(failing.context)).toBe(false);
		expect(state.endpointId).toBe('we_000000000001');
		expect(await hooks.delete.call(hookContext(state, () => ({})).context)).toBe(true);
		expect(state).toEqual({});
	});
});

describe('signature', () => {
	const now = 1_800_000_000;
	const rawBody = '{"webhook_event":"payin.complete"}';
	const sign = (body: string, timestamp: number) =>
		`v1,${createHmac('sha256', Buffer.from('a very secret key')).update(`msg_1.${timestamp}.${body}`).digest('base64')}`;
	const call = { secret: SECRET, rawBody, id: 'msg_1', timestamp: String(now), nowInSeconds: now };

	it('accepts a signed call, also next to a signature from an older secret', () => {
		expect(isValidSignature({ ...call, signature: sign(rawBody, now) })).toBe(true);
		expect(isValidSignature({ ...call, signature: `v1,b2xk ${sign(rawBody, now)}` })).toBe(true);
	});

	it.each([
		['a changed body', { rawBody: '{}' }],
		['an old call', { nowInSeconds: now + 301 }],
		['a timestamp that is not a number', { timestamp: 'x' }],
		['no signature', { signature: undefined }],
		['a signature without a version', { signature: 'abc' }],
		['another secret', { secret: `whsec_${Buffer.from('other').toString('base64')}` }],
	])('refuses %s', (_, change) => {
		expect(isValidSignature({ ...call, signature: sign(rawBody, now), ...change })).toBe(false);
	});

	it('starts the workflow only for a valid call', async () => {
		const timestamp = Math.floor(Date.now() / 1000);
		const receive = async (signature: string, state: IDataObject = { secret: SECRET }) => {
			const json = vi.fn();
			const status = vi.fn(() => ({ json }));
			const result = await trigger.webhook.call({
				getHeaderData: () => ({
					'svix-id': 'msg_1',
					'svix-timestamp': String(timestamp),
					'svix-signature': signature,
				}),
				getWorkflowStaticData: () => state,
				getRequestObject: () => ({ rawBody: Buffer.from(rawBody) }),
				getResponseObject: () => ({ status }),
				getBodyData: () => JSON.parse(rawBody),
				helpers: { returnJsonArray: (data: IDataObject) => [{ json: data }] },
			} as unknown as IWebhookFunctions);
			return { result, status };
		};

		const valid = await receive(sign(rawBody, timestamp));
		expect(valid.result.workflowData).toEqual([[{ json: { webhook_event: 'payin.complete' } }]]);

		for (const refused of [await receive('v1,bad'), await receive(sign(rawBody, timestamp), {})]) {
			expect(refused.status).toHaveBeenCalledWith(401);
			expect(refused.result).toEqual({ noWebhookResponse: true });
		}
	});
});
