import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class BlindPayApi implements ICredentialType {
	name = 'blindPayApi';

	displayName = 'BlindPay API';

	icon: Icon = { light: 'file:../icons/blindpay.svg', dark: 'file:../icons/blindpay.dark.svg' };

	documentationUrl = 'https://blindpay.com/docs/learn/api-keys';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Create it in the BlindPay dashboard, in the API Keys tab of your instance',
		},
		{
			displayName: 'Instance ID',
			name: 'instanceId',
			type: 'string',
			default: '',
			required: true,
			placeholder: 'in_000000000000',
			description:
				'The instance the API key belongs to. A development instance simulates payments, a production instance moves real money.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.blindpay.com/v1',
			url: '=/instances/{{$credentials.instanceId}}',
			method: 'GET',
		},
	};
}
