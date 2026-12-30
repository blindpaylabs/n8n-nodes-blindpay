import {
	NodeApiError,
	NodeConnectionTypes,
	type IDataObject,
	type IHookFunctions,
	type INodePropertyOptions,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
	type JsonObject,
} from 'n8n-workflow';
import { isValidSignature } from './signature';
import { blindPayRequest } from './transport';

const ALL_EVENTS = '*';

export const eventOptions: INodePropertyOptions[] = [
	{ name: 'All Events', value: ALL_EVENTS },
	{ name: 'Bank Account Added', value: 'bankAccount.new' },
	{ name: 'Blockchain Wallet Added', value: 'blockchainWallet.new' },
	{ name: 'Blockchain Wallet Updated', value: 'blockchainWallet.update' },
	{ name: 'Customer Created', value: 'customer.new' },
	{ name: 'Customer Deleted', value: 'customer.delete' },
	{ name: 'Customer Updated', value: 'customer.update' },
	{ name: 'Limit Increase Requested', value: 'limitIncrease.new' },
	{ name: 'Limit Increase Updated', value: 'limitIncrease.update' },
	{ name: 'Payable Completed', value: 'payable.complete' },
	{ name: 'Payable Created', value: 'payable.new' },
	{ name: 'Payable Updated', value: 'payable.update' },
	{ name: 'Payin Created', value: 'payin.new' },
	{ name: 'Payin Finished', value: 'payin.complete' },
	{ name: 'Payin Partner Fee Paid', value: 'payin.partnerFee' },
	{ name: 'Payin Updated', value: 'payin.update' },
	{ name: 'Payout Created', value: 'payout.new' },
	{ name: 'Payout Finished', value: 'payout.complete' },
	{ name: 'Payout Partner Fee Paid', value: 'payout.partnerFee' },
	{ name: 'Payout Updated', value: 'payout.update' },
	{ name: 'Terms of Service Accepted', value: 'tos.accept' },
	{ name: 'Transfer Completed', value: 'transfer.complete' },
	{ name: 'Transfer Created', value: 'transfer.new' },
	{ name: 'Transfer Updated', value: 'transfer.update' },
	{ name: 'Virtual Account Approved', value: 'virtualAccount.complete' },
	{ name: 'Virtual Account Requested', value: 'virtualAccount.new' },
	{ name: 'Wallet Created', value: 'wallet.new' },
	{ name: 'Wallet Deposit Received', value: 'wallet.inbound' },
	{ name: 'Wallet Updated', value: 'wallet.update' },
];

interface WebhookEndpoint extends IDataObject {
	id: string;
	url: string;
}

async function removeEndpoint(this: IHookFunctions, id: string): Promise<void> {
	await blindPayRequest(this, 'DELETE', `/webhook-endpoints/${encodeURIComponent(id)}`);
}

export class BlindPayTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'BlindPay Trigger',
		name: 'blindPayTrigger',
		icon: { light: 'file:../../icons/blindpay.svg', dark: 'file:../../icons/blindpay.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when a payout, payin, customer or wallet changes in BlindPay',
		defaults: {
			name: 'BlindPay Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'blindPayApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: eventOptions,
				default: ['payout.complete'],
				description:
					'The events that start the workflow. A payout that fails sends Payout Updated, not Payout Finished.',
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const state = this.getWorkflowStaticData('node');
				if (!state.endpointId || !state.secret) return false;

				const endpoints = await blindPayRequest<WebhookEndpoint[]>(
					this,
					'GET',
					'/webhook-endpoints',
				);
				const url = this.getNodeWebhookUrl('default');
				return endpoints.some(
					(endpoint) => endpoint.id === state.endpointId && endpoint.url === url,
				);
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const events = this.getNodeParameter('events') as string[];
				const { id } = await blindPayRequest<{ id: string }>(this, 'POST', '/webhook-endpoints', {
					body: {
						url: this.getNodeWebhookUrl('default'),
						events: events.includes(ALL_EVENTS) ? [] : events,
					},
				});

				try {
					const { key } = await blindPayRequest<{ key: string }>(
						this,
						'GET',
						`/webhook-endpoints/${encodeURIComponent(id)}/secret`,
					);
					Object.assign(this.getWorkflowStaticData('node'), { endpointId: id, secret: key });
				} catch (error) {
					// Without the secret no call can be verified, so do not leave the endpoint behind.
					await removeEndpoint.call(this, id);
					throw new NodeApiError(this.getNode(), error as JsonObject);
				}
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const state = this.getWorkflowStaticData('node');
				if (state.endpointId) {
					try {
						await removeEndpoint.call(this, state.endpointId as string);
					} catch (error) {
						this.logger.warn(
							`BlindPay could not remove the webhook endpoint ${state.endpointId as string}: ${(error as Error).message}`,
						);
						return false;
					}
				}
				delete state.endpointId;
				delete state.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const headers = this.getHeaderData();
		const { secret } = this.getWorkflowStaticData('node') as { secret?: string };

		const valid =
			secret !== undefined &&
			isValidSignature({
				secret,
				rawBody: this.getRequestObject().rawBody.toString('utf8'),
				id: headers['svix-id'] as string | undefined,
				timestamp: headers['svix-timestamp'] as string | undefined,
				signature: headers['svix-signature'] as string | undefined,
			});

		if (!valid) {
			this.getResponseObject().status(401).json({ message: 'Invalid signature' });
			return { noWebhookResponse: true };
		}

		return { workflowData: [this.helpers.returnJsonArray(this.getBodyData())] };
	}
}
