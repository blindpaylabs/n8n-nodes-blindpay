import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

type Show = Record<string, string[]>;

const show = (resource: string[], operation: string[], extra: Show = {}) => ({
	show: { resource, operation, ...extra },
});

export const networkOptions: INodePropertyOptions[] = [
	{ name: 'Arbitrum', value: 'arbitrum' },
	{ name: 'Arbitrum Sepolia (Development)', value: 'arbitrum_sepolia' },
	{ name: 'Arc', value: 'arc' },
	{ name: 'Arc Testnet (Development)', value: 'arc_testnet' },
	{ name: 'Base', value: 'base' },
	{ name: 'Base Sepolia (Development)', value: 'base_sepolia' },
	{ name: 'Ethereum', value: 'ethereum' },
	{ name: 'Ethereum Sepolia (Development)', value: 'sepolia' },
	{ name: 'Polygon', value: 'polygon' },
	{ name: 'Polygon Amoy (Development)', value: 'polygon_amoy' },
	{ name: 'Solana', value: 'solana' },
	{ name: 'Solana Devnet (Development)', value: 'solana_devnet' },
	{ name: 'Stellar', value: 'stellar' },
	{ name: 'Stellar Testnet (Development)', value: 'stellar_testnet' },
	{ name: 'Tempo', value: 'tempo' },
	{ name: 'Tempo Testnet (Development)', value: 'tempo_testnet' },
	{ name: 'Tron', value: 'tron' },
];

export const tokenOptions: INodePropertyOptions[] = [
	{ name: 'USDB (Development)', value: 'USDB' },
	{ name: 'USDC', value: 'USDC' },
	{ name: 'USDT', value: 'USDT' },
];

const paymentStatusOptions: INodePropertyOptions[] = [
	{ name: 'Completed', value: 'completed' },
	{ name: 'Failed', value: 'failed' },
	{ name: 'On Hold', value: 'on_hold' },
	{ name: 'Processing', value: 'processing' },
	{ name: 'Refunded', value: 'refunded' },
];

const resource: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Bank Account', value: 'bankAccount' },
		{ name: 'Customer', value: 'customer' },
		{ name: 'Payin', value: 'payin' },
		{ name: 'Payin Quote', value: 'payinQuote' },
		{ name: 'Payout', value: 'payout' },
		{ name: 'Payout Quote', value: 'payoutQuote' },
		{ name: 'Wallet', value: 'wallet' },
	],
	default: 'payout',
};

const operations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['bankAccount'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get a bank account of a customer',
				action: 'Get a bank account',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many bank accounts of a customer',
				action: 'Get many bank accounts',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['customer'] } },
		options: [
			{ name: 'Get', value: 'get', description: 'Get a customer', action: 'Get a customer' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many customers',
				action: 'Get many customers',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['payin'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Create a payin from a payin quote and get the payment instructions',
				action: 'Create a payin',
			},
			{ name: 'Get', value: 'get', description: 'Get a payin', action: 'Get a payin' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many payins',
				action: 'Get many payins',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['payinQuote'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Price a local payment that arrives as stablecoins in a wallet',
				action: 'Create a payin quote',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['payout'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Pay a bank account from a payout quote. This moves money.',
				action: 'Create a payout',
			},
			{ name: 'Get', value: 'get', description: 'Get a payout', action: 'Get a payout' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many payouts',
				action: 'Get many payouts',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['payoutQuote'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Price a payout to a bank account, with the rate and every fee',
				action: 'Create a payout quote',
			},
			{
				name: 'Get FX Rate',
				value: 'getFxRate',
				description: 'Get the current rate from a stablecoin to a local currency',
				action: 'Get an fx rate',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['wallet'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get a BlindPay-managed wallet of a customer',
				action: 'Get a wallet',
			},
			{
				name: 'Get Balance',
				value: 'getBalance',
				description: 'Get the stablecoin balance of a BlindPay-managed wallet',
				action: 'Get the balance of a wallet',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many BlindPay-managed wallets of a customer',
				action: 'Get many wallets',
			},
		],
		default: 'getAll',
	},
];

const ids: INodeProperties[] = [
	{
		displayName: 'Customer ID',
		name: 'customerId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 're_000000000000',
		displayOptions: { show: { resource: ['bankAccount', 'wallet'] } },
	},
	{
		displayName: 'Customer ID',
		name: 'customerId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 're_000000000000',
		displayOptions: show(['customer'], ['get']),
	},
	{
		displayName: 'Bank Account ID',
		name: 'bankAccountId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'ba_000000000000',
		displayOptions: show(['bankAccount'], ['get']),
	},
	{
		displayName: 'Wallet ID',
		name: 'walletId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'bl_000000000000',
		displayOptions: show(['wallet'], ['get', 'getBalance']),
	},
	{
		displayName: 'Payout ID',
		name: 'payoutId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'po_000000000000',
		displayOptions: show(['payout'], ['get']),
	},
	{
		displayName: 'Payin ID',
		name: 'payinId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'pi_000000000000',
		displayOptions: show(['payin'], ['get']),
	},
];

const quoteAmount: INodeProperties[] = [
	{
		displayName: 'Amount in Cents',
		name: 'requestAmount',
		type: 'number',
		required: true,
		typeOptions: { minValue: 1, numberPrecision: 0 },
		default: 1000,
		description: 'The amount as a whole number of cents. 1000 is 10.00 and 2050 is 20.50.',
		displayOptions: { show: { resource: ['payoutQuote', 'payinQuote'] } },
	},
	{
		displayName: 'Amount Refers To',
		name: 'currencyType',
		type: 'options',
		options: [
			{
				name: 'What the Receiver Gets',
				value: 'receiver',
				description: 'The amount is in the currency that arrives',
			},
			{
				name: 'What the Sender Pays',
				value: 'sender',
				description: 'The amount is in the currency that leaves',
			},
		],
		default: 'sender',
		displayOptions: { show: { resource: ['payoutQuote', 'payinQuote'] } },
	},
];

const quoteOptions = (resourceName: string, options: INodeProperties[]): INodeProperties => ({
	displayName: 'Additional Fields',
	name: 'additionalFields',
	type: 'collection',
	placeholder: 'Add Field',
	default: {},
	displayOptions: show([resourceName], ['create']),
	options,
});

const coverFees: INodeProperties = {
	displayName: 'Sender Covers Fees',
	name: 'cover_fees',
	type: 'boolean',
	default: false,
	description: 'Whether the sender pays the fees on top, instead of the receiver getting less',
};

const partnerFee: INodeProperties = {
	displayName: 'Partner Fee ID',
	name: 'partner_fee_id',
	type: 'string',
	default: '',
	description: 'The partner fee to add to this quote',
};

const payoutQuote: INodeProperties[] = [
	{
		displayName: 'Bank Account ID',
		name: 'bankAccountId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'ba_000000000000',
		description: 'The bank account that receives the payout',
		displayOptions: show(['payoutQuote'], ['create']),
	},
	{
		displayName: 'Network',
		name: 'network',
		type: 'options',
		options: networkOptions,
		default: 'base',
		description: 'The blockchain that the stablecoins leave from',
		displayOptions: show(['payoutQuote'], ['create']),
	},
	{
		displayName: 'Token',
		name: 'token',
		type: 'options',
		options: tokenOptions,
		default: 'USDC',
		description: 'The stablecoin to pay with. Development instances only use USDB.',
		displayOptions: show(['payoutQuote'], ['create']),
	},
	{
		displayName: 'From',
		name: 'from',
		type: 'options',
		options: tokenOptions,
		default: 'USDC',
		description: 'The stablecoin to convert from',
		displayOptions: show(['payoutQuote'], ['getFxRate']),
	},
	{
		displayName: 'To',
		name: 'to',
		type: 'options',
		options: [
			{ name: 'ARS', value: 'ARS' },
			{ name: 'BRL', value: 'BRL' },
			{ name: 'COP', value: 'COP' },
			{ name: 'EUR', value: 'EUR' },
			{ name: 'GBP', value: 'GBP' },
			{ name: 'MXN', value: 'MXN' },
			{ name: 'USD', value: 'USD' },
		],
		default: 'BRL',
		description: 'The local currency to convert to',
		displayOptions: show(['payoutQuote'], ['getFxRate']),
	},
	...quoteAmount,
	quoteOptions('payoutQuote', [
		{
			displayName: 'Description',
			name: 'description',
			type: 'string',
			default: '',
		},
		partnerFee,
		{
			displayName: 'Refund Wallet Address',
			name: 'refund_wallet_address',
			type: 'string',
			default: '',
			description:
				'Where a refund goes if the payout fails. Left empty, it goes back to the sending wallet.',
		},
		coverFees,
	]),
];

const payinQuote: INodeProperties[] = [
	{
		displayName: 'Payment Method',
		name: 'paymentMethod',
		type: 'options',
		options: [
			{ name: 'ACH', value: 'ach' },
			{ name: 'Faster Payments', value: 'faster_payments' },
			{ name: 'Pix', value: 'pix' },
			{ name: 'PSE', value: 'pse' },
			{ name: 'RTP', value: 'rtp' },
			{ name: 'SEPA', value: 'sepa' },
			{ name: 'SPEI', value: 'spei' },
			{ name: 'SWIFT', value: 'international_swift' },
			{ name: 'TED', value: 'ted' },
			{ name: 'Transfers 3.0', value: 'transfers' },
			{ name: 'Wire', value: 'wire' },
		],
		default: 'pix',
		description: 'How the payer sends the local currency',
		displayOptions: show(['payinQuote'], ['create']),
	},
	{
		displayName: 'Receiving Wallet',
		name: 'walletType',
		type: 'options',
		options: [
			{ name: 'BlindPay-Managed Wallet', value: 'wallet_id' },
			{ name: 'External Blockchain Wallet', value: 'blockchain_wallet_id' },
		],
		default: 'wallet_id',
		displayOptions: show(['payinQuote'], ['create']),
	},
	{
		displayName: 'Wallet ID',
		name: 'receivingWalletId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'bl_000000000000',
		description: 'The wallet that receives the stablecoins. It also decides the network.',
		displayOptions: show(['payinQuote'], ['create']),
	},
	{
		displayName: 'Token',
		name: 'token',
		type: 'options',
		options: tokenOptions,
		default: 'USDC',
		description: 'The stablecoin to receive. Development instances only use USDB.',
		displayOptions: show(['payinQuote'], ['create']),
	},
	quoteOptions('payinQuote', [
		partnerFee,
		{
			displayName: 'Payer Rules (JSON)',
			name: 'payer_rules',
			type: 'json',
			default: '{}',
			description:
				'Who may pay, for example {"pix_allowed_tax_ids": ["00000000000"]}. PSE needs the payer details here.',
		},
		coverFees,
	]),
];

const payout: INodeProperties[] = [
	{
		displayName:
			'On a production instance this moves real money. Create the quote first: it expires after 5 minutes and works once.',
		name: 'payoutNotice',
		type: 'notice',
		default: '',
		displayOptions: show(['payout'], ['create']),
	},
	{
		displayName: 'Quote ID',
		name: 'quoteId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'qu_000000000000',
		description: 'The ID that the Create a Payout Quote operation returned',
		displayOptions: show(['payout'], ['create']),
	},
	{
		displayName: 'Pay From',
		name: 'payFrom',
		type: 'options',
		options: [
			{
				name: 'BlindPay-Managed Wallet',
				value: 'wallet_id',
				description: 'BlindPay signs the transaction, on any network',
			},
			{
				name: 'External EVM Wallet',
				value: 'sender_wallet_address',
				description: 'The wallet must approve the token before this step',
			},
		],
		default: 'wallet_id',
		displayOptions: show(['payout'], ['create']),
	},
	{
		displayName: 'Wallet ID',
		name: 'walletId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'bl_000000000000',
		displayOptions: show(['payout'], ['create'], { payFrom: ['wallet_id'] }),
	},
	{
		displayName: 'Wallet Address',
		name: 'senderWalletAddress',
		type: 'string',
		required: true,
		default: '',
		placeholder: '0x0000000000000000000000000000000000000000',
		displayOptions: show(['payout'], ['create'], { payFrom: ['sender_wallet_address'] }),
	},
];

const payin: INodeProperties[] = [
	{
		displayName: 'Payin Quote ID',
		name: 'payinQuoteId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'qu_000000000000',
		description:
			'The ID that the Create a Payin Quote operation returned. The quote expires after 5 minutes.',
		displayOptions: show(['payin'], ['create']),
	},
];

const listResources = ['bankAccount', 'customer', 'payin', 'payout', 'wallet'];

const lists: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: show(listResources, ['getAll']),
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: {
			show: { resource: listResources, operation: ['getAll'], returnAll: [false] },
		},
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(['customer'], ['getAll']),
		options: [
			{
				displayName: 'Country',
				name: 'country',
				type: 'string',
				default: '',
				placeholder: 'BR',
				description: 'Two-letter country code',
			},
			{
				displayName: 'Customer Name',
				name: 'customer_name',
				type: 'string',
				default: '',
				description: 'Matches part of the name',
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Approved', value: 'approved' },
					{ name: 'Approved With Open Request', value: 'approved_rfi' },
					{ name: 'Awaiting Contract', value: 'awaiting_contract' },
					{ name: 'Compliance Request', value: 'compliance_request' },
					{ name: 'Deprecated', value: 'deprecated' },
					{ name: 'Pending Review', value: 'pending_review' },
					{ name: 'Rejected', value: 'rejected' },
					{ name: 'Verifying', value: 'verifying' },
				],
				default: 'approved',
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(['payin', 'payout'], ['getAll']),
		options: [
			{
				displayName: 'Bank Account ID',
				name: 'bank_account_id',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Country',
				name: 'country',
				type: 'string',
				default: '',
				placeholder: 'BR',
				description: 'Two-letter country code',
			},
			{
				displayName: 'Customer ID',
				name: 'customer_id',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Customer Name',
				name: 'customer_name',
				type: 'string',
				default: '',
				description: 'Matches part of the name',
			},
			{
				displayName: 'Network',
				name: 'network',
				type: 'options',
				options: networkOptions,
				default: 'base',
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: paymentStatusOptions,
				default: 'completed',
			},
			{
				displayName: 'Token',
				name: 'token',
				type: 'options',
				options: tokenOptions,
				default: 'USDC',
			},
		],
	},
];

export const blindPayProperties: INodeProperties[] = [
	resource,
	...operations,
	...ids,
	...payinQuote,
	...payoutQuote,
	...payout,
	...payin,
	...lists,
];
