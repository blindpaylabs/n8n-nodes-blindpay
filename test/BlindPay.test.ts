import { describe, expect, it } from 'vitest';
import { blindPayProperties, networkOptions, tokenOptions } from '../nodes/BlindPay/descriptions';
import { operations } from '../nodes/BlindPay/operations';
import contract from './api-contract.json';
import { runNode } from './helpers';

const payoutQuote = {
	resource: 'payoutQuote',
	operation: 'create',
	bankAccountId: 'ba_000000000001',
	network: 'base',
	token: 'USDC',
	requestAmount: 1000,
	currencyType: 'sender',
};
const payinQuote = {
	resource: 'payinQuote',
	operation: 'create',
	paymentMethod: 'pix',
	walletType: 'wallet_id',
	receivingWalletId: 'bl_000000000001',
	token: 'USDC',
	requestAmount: 2050,
	currencyType: 'receiver',
};

describe('the menu', () => {
	it('offers exactly the operations that the node can run', () => {
		const offered = blindPayProperties
			.filter((property) => property.name === 'operation')
			.flatMap((property) => {
				const [resource] = property.displayOptions?.show?.resource as string[];
				return (property.options as Array<{ value: string }>).map((o) => `${resource}.${o.value}`);
			});
		const supported = Object.entries(operations).flatMap(([resource, byName]) =>
			Object.keys(byName).map((name) => `${resource}.${name}`),
		);
		expect(offered.sort()).toEqual(supported.sort());
	});

	it('offers exactly the networks and tokens of the API', () => {
		const { network, token } = contract['POST /quotes'].body.properties;
		expect(networkOptions.map((o) => o.value).sort()).toEqual([...network.enum].sort());
		expect(tokenOptions.map((o) => o.value).sort()).toEqual([...token.enum].sort());
	});
});

describe('payouts', () => {
	it('prices a payout and leaves out optional fields that are empty', async () => {
		const { requests } = await runNode([
			{ ...payoutQuote, additionalFields: { description: '', cover_fees: true } },
		]);
		expect(requests[0]).toMatchObject({
			operation: 'POST /quotes',
			body: { request_amount: 1000, bank_account_id: 'ba_000000000001', cover_fees: true },
		});
		expect(requests[0].body).not.toHaveProperty('description');
	});

	it.each([
		[
			'wallet_id',
			{ walletId: ' bl_000000000001 ' },
			{ quote_id: 'qu_000000000001', wallet_id: 'bl_000000000001' },
		],
		[
			'sender_wallet_address',
			{ senderWalletAddress: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
			{
				quote_id: 'qu_000000000001',
				sender_wallet_address: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
			},
		],
	])('pays from %s', async (payFrom, fields, body) => {
		const { requests } = await runNode([
			{ resource: 'payout', operation: 'create', quoteId: 'qu_000000000001', payFrom, ...fields },
		]);
		expect(requests[0]).toMatchObject({ operation: 'POST /payouts/evm', body });
	});

	it('sends the same idempotency key when n8n retries the step, and another in a new run', async () => {
		const item = {
			resource: 'payout',
			operation: 'create',
			quoteId: 'qu_000000000001',
			payFrom: 'wallet_id',
			walletId: 'bl_000000000001',
		};
		const keyOf = async (executionId: string) =>
			(await runNode([item], undefined, { executionId })).requests[0].headers?.['Idempotency-Key'];
		expect(await keyOf('7')).toBe(await keyOf('7'));
		expect(await keyOf('7')).not.toBe(await keyOf('8'));
	});

	it('gets an fx rate', async () => {
		const { requests } = await runNode([
			{
				resource: 'payoutQuote',
				operation: 'getFxRate',
				from: 'USDC',
				to: 'BRL',
				requestAmount: 1000,
				currencyType: 'sender',
			},
		]);
		expect(requests[0].operation).toBe('POST /quotes/fx');
	});
});

describe('payins', () => {
	it('prices a payin to either kind of wallet', async () => {
		const { requests } = await runNode([
			{ ...payinQuote, additionalFields: { payer_rules: '{"pix_allowed_tax_ids":["1"]}' } },
			{ ...payinQuote, walletType: 'blockchain_wallet_id', receivingWalletId: 'bw_000000000001' },
		]);
		expect(requests[0].body).toMatchObject({
			wallet_id: 'bl_000000000001',
			payer_rules: { pix_allowed_tax_ids: ['1'] },
		});
		expect(requests[1].body).toMatchObject({ blockchain_wallet_id: 'bw_000000000001' });
		expect(requests[1].body).not.toHaveProperty('wallet_id');
	});

	it('refuses payer rules that are not JSON before it calls the API', async () => {
		await expect(
			runNode([{ ...payinQuote, additionalFields: { payer_rules: '{oops' } }]),
		).rejects.toThrow('Payer Rules must be valid JSON');
	});

	it('creates a payin from a quote', async () => {
		const { requests } = await runNode([
			{ resource: 'payin', operation: 'create', payinQuoteId: 'qu_000000000001' },
		]);
		expect(requests[0]).toMatchObject({
			operation: 'POST /payins/evm',
			body: { payin_quote_id: 'qu_000000000001' },
		});
	});
});

describe('lists', () => {
	const pages = (total: number) => (request: { qs?: Record<string, unknown> }) => {
		const size = Number(request.qs?.limit);
		const start = Number(request.qs?.starting_after ?? 0);
		const data = Array.from({ length: Math.min(size, total - start) }, (_, k) => ({
			id: start + k + 1,
		}));
		const end = start + data.length;
		return {
			data,
			pagination: { has_more: end < total, next_page: end < total ? String(end) : null },
		};
	};

	it('returns every row once when Return All is on', async () => {
		const { output, requests } = await runNode(
			[{ resource: 'payout', operation: 'getAll', returnAll: true, filters: { status: 'failed' } }],
			pages(450) as never,
		);
		expect(new Set(output.map((row) => row.json.id)).size).toBe(450);
		expect(requests.map((r) => r.qs?.starting_after)).toEqual([undefined, '200', '400']);
		expect(requests.every((r) => r.qs?.status === 'failed')).toBe(true);
	});

	it.each([1, 10, 60, 1000, 1200])(
		'returns %i rows with page sizes that the API accepts',
		async (limit) => {
			const { output } = await runNode(
				[{ resource: 'customer', operation: 'getAll', returnAll: false, limit, filters: {} }],
				pages(5000) as never,
			);
			expect(output).toHaveLength(limit);
		},
	);

	it('cuts the plain list of one customer', async () => {
		const { output, requests } = await runNode(
			[
				{
					resource: 'wallet',
					operation: 'getAll',
					customerId: 're_000000000001',
					returnAll: false,
					limit: 2,
				},
			],
			() => [{ id: 1 }, { id: 2 }, { id: 3 }],
		);
		expect(output).toHaveLength(2);
		expect(requests[0].operation).toBe('GET /customers/{customer_id}/wallets');
	});
});

describe('single records', () => {
	it.each([
		[{ resource: 'customer', customerId: 're_000000000001' }, 'GET /customers/{id}'],
		[{ resource: 'payout', payoutId: 'po_000000000001' }, 'GET /payouts/{id}'],
		[{ resource: 'payin', payinId: 'pi_000000000001' }, 'GET /payins/{id}'],
		[
			{ resource: 'bankAccount', customerId: 're_000000000001', bankAccountId: 'ba_000000000001' },
			'GET /customers/{customer_id}/bank-accounts/{id}',
		],
		[
			{ resource: 'wallet', customerId: 're_000000000001', walletId: 'bl_000000000001' },
			'GET /customers/{customer_id}/wallets/{id}',
		],
		[
			{
				resource: 'wallet',
				operation: 'getBalance',
				customerId: 're_000000000001',
				walletId: 'bl_000000000001',
			},
			'GET /customers/{customer_id}/wallets/{id}/balance',
		],
	])('%j', async (item, operation) => {
		const { requests } = await runNode([{ operation: 'get', ...item }]);
		expect(requests[0].operation).toBe(operation);
	});

	it('keeps an ID from changing the path', async () => {
		const { requests } = await runNode([
			{ resource: 'payin', operation: 'get', payinId: '../payouts' },
		]);
		expect(requests[0].url).toMatch(/\/payins\/\.\.%2Fpayouts$/);
	});
});

describe('errors', () => {
	const items = [
		{ resource: 'payin', operation: 'get', payinId: 'pi_000000000001' },
		{ resource: 'payin', operation: 'get', payinId: 'pi_000000000002' },
	];
	const failFirst = ({ url }: { url: string }) => {
		if (url.endsWith('pi_000000000001')) throw new Error('not found');
		return { id: 'pi_000000000002' };
	};

	it('stops with the number of the item that failed', async () => {
		await expect(runNode(items, failFirst)).rejects.toMatchObject({ context: { itemIndex: 0 } });
	});

	it('goes on to the next item when the node is set to continue', async () => {
		const { output } = await runNode(items, failFirst, { continueOnFail: true });
		expect(output).toEqual([
			{ json: { error: 'not found' }, pairedItem: { item: 0 } },
			{ json: { id: 'pi_000000000002' }, pairedItem: { item: 1 } },
		]);
	});
});
