import { jsonParse, type IDataObject, type IExecuteFunctions } from 'n8n-workflow';
import { blindPayRequest, blindPayRequestAllItems } from './transport';

type Operation = (this: IExecuteFunctions, i: number) => Promise<IDataObject | IDataObject[]>;

function text(this: IExecuteFunctions, name: string, i: number): string {
	return (this.getNodeParameter(name, i) as string).trim();
}

function pathId(this: IExecuteFunctions, name: string, i: number): string {
	return encodeURIComponent(text.call(this, name, i));
}

/** An empty optional field means "not set", so it must not reach the API as an empty string. */
function withoutEmpty(fields: IDataObject): IDataObject {
	return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== ''));
}

/** Lets n8n retry a failed step without creating the payment twice. */
function idempotencyKey(this: IExecuteFunctions, quoteId: string): string {
	return `n8n-${this.getExecutionId()}-${quoteId}`;
}

function limitOf(this: IExecuteFunctions, i: number): number | undefined {
	return this.getNodeParameter('returnAll', i)
		? undefined
		: (this.getNodeParameter('limit', i) as number);
}

/** Payments and customers: the API returns pages. */
const listPages = (path: string): Operation =>
	async function (i) {
		const filters = withoutEmpty(this.getNodeParameter('filters', i, {}) as IDataObject);
		return await blindPayRequestAllItems(this, path, filters, limitOf.call(this, i));
	};

/** Bank accounts and wallets: the API returns the whole list of one customer. */
const listOfCustomer = (path: string): Operation =>
	async function (i) {
		const customerId = pathId.call(this, 'customerId', i);
		const rows = await blindPayRequest<IDataObject[]>(
			this,
			'GET',
			`/customers/${customerId}/${path}`,
		);
		return rows.slice(0, limitOf.call(this, i));
	};

const getOfCustomer = (path: string, idName: string, suffix = ''): Operation =>
	async function (i) {
		const customerId = pathId.call(this, 'customerId', i);
		const id = pathId.call(this, idName, i);
		return await blindPayRequest(this, 'GET', `/customers/${customerId}/${path}/${id}${suffix}`);
	};

const get = (path: string, idName: string): Operation =>
	async function (i) {
		return await blindPayRequest(this, 'GET', `${path}/${pathId.call(this, idName, i)}`);
	};

function amount(this: IExecuteFunctions, i: number): IDataObject {
	return {
		request_amount: this.getNodeParameter('requestAmount', i) as number,
		currency_type: this.getNodeParameter('currencyType', i) as string,
	};
}

export const operations: Record<string, Record<string, Operation>> = {
	bankAccount: {
		get: getOfCustomer('bank-accounts', 'bankAccountId'),
		getAll: listOfCustomer('bank-accounts'),
	},
	customer: {
		get: get('/customers', 'customerId'),
		getAll: listPages('/customers'),
	},
	payin: {
		get: get('/payins', 'payinId'),
		getAll: listPages('/payins'),
		async create(i) {
			const quoteId = text.call(this, 'payinQuoteId', i);
			return await blindPayRequest(this, 'POST', '/payins/evm', {
				body: { payin_quote_id: quoteId },
				idempotencyKey: idempotencyKey.call(this, quoteId),
			});
		},
	},
	payinQuote: {
		async create(i) {
			const { payer_rules: payerRules, ...fields } = this.getNodeParameter(
				'additionalFields',
				i,
				{},
			) as IDataObject;
			const body: IDataObject = {
				...amount.call(this, i),
				payment_method: this.getNodeParameter('paymentMethod', i) as string,
				[this.getNodeParameter('walletType', i) as string]: text.call(this, 'receivingWalletId', i),
				token: this.getNodeParameter('token', i) as string,
				...withoutEmpty(fields),
			};
			if (payerRules) {
				body.payer_rules =
					typeof payerRules === 'string'
						? jsonParse<IDataObject>(payerRules, {
								errorMessage: 'Payer Rules must be valid JSON',
							})
						: (payerRules as IDataObject);
			}
			return await blindPayRequest(this, 'POST', '/payin-quotes', { body });
		},
	},
	payout: {
		get: get('/payouts', 'payoutId'),
		getAll: listPages('/payouts'),
		async create(i) {
			const quoteId = text.call(this, 'quoteId', i);
			const payFrom = this.getNodeParameter('payFrom', i) as string;
			const source = payFrom === 'wallet_id' ? 'walletId' : 'senderWalletAddress';
			return await blindPayRequest(this, 'POST', '/payouts/evm', {
				body: { quote_id: quoteId, [payFrom]: text.call(this, source, i) },
				idempotencyKey: idempotencyKey.call(this, quoteId),
			});
		},
	},
	payoutQuote: {
		async create(i) {
			const fields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
			return await blindPayRequest(this, 'POST', '/quotes', {
				body: {
					...amount.call(this, i),
					bank_account_id: text.call(this, 'bankAccountId', i),
					network: this.getNodeParameter('network', i) as string,
					token: this.getNodeParameter('token', i) as string,
					...withoutEmpty(fields),
				},
			});
		},
		async getFxRate(i) {
			return await blindPayRequest(this, 'POST', '/quotes/fx', {
				body: {
					...amount.call(this, i),
					from: this.getNodeParameter('from', i) as string,
					to: this.getNodeParameter('to', i) as string,
				},
			});
		},
	},
	wallet: {
		get: getOfCustomer('wallets', 'walletId'),
		getAll: listOfCustomer('wallets'),
		getBalance: getOfCustomer('wallets', 'walletId', '/balance'),
	},
};
