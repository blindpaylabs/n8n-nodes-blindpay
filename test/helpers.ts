import Ajv from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import type { IDataObject, IExecuteFunctions, IHttpRequestOptions } from 'n8n-workflow';
import { BlindPay } from '../nodes/BlindPay/BlindPay.node';
import contract from './api-contract.json';

const ajv = addFormats(new Ajv({ strict: false, allErrors: true }));
const PREFIX = 'https://api.blindpay.com/v1/instances/in_1';

type Contract = Record<string, { query: Record<string, object>; body: object | null }>;

/** Fails when a request does not match the published OpenAPI spec (saved in api-contract.json). */
export function checkAgainstApi({ method, url, body, qs }: IHttpRequestOptions): string {
	if (!url.startsWith(PREFIX)) throw new Error(`Unexpected URL ${url}`);
	const path = url.slice(PREFIX.length);
	const candidates = Object.keys(contract).filter((key) => {
		const [verb, template] = key.split(' ');
		return verb === method && new RegExp(`^${template.replace(/\{\w+\}/g, '[^/]+')}$`).test(path);
	});
	const key = candidates.find((candidate) => !candidate.includes('{')) ?? candidates[0];
	if (!key) throw new Error(`The API has no ${method} ${path}`);

	const spec = (contract as unknown as Contract)[key];
	if (body && !spec.body) throw new Error(`${key} takes no body`);
	if (spec.body) {
		const validate = ajv.compile({ ...spec.body, additionalProperties: false });
		if (!validate(body)) throw new Error(`${key}: ${ajv.errorsText(validate.errors)}`);
	}
	for (const [name, value] of Object.entries(qs ?? {})) {
		if (!spec.query[name]) throw new Error(`${key} has no query parameter ${name}`);
		const validate = ajv.compile(spec.query[name]);
		if (!validate(value)) throw new Error(`${key}?${name}: ${ajv.errorsText(validate.errors)}`);
	}
	return key;
}

export async function runNode(
	items: IDataObject[],
	respond: (request: IHttpRequestOptions) => unknown = () => ({ id: 'ok' }),
	{ continueOnFail = false, executionId = '7' } = {},
) {
	const requests: Array<IHttpRequestOptions & { operation: string }> = [];
	const context = {
		getInputData: () => items.map((json) => ({ json })),
		getNodeParameter: (name: string, i: number, fallback?: unknown) => {
			const value = items[i][name] ?? fallback;
			if (value === undefined) throw new Error(`Could not get parameter "${name}"`);
			return value;
		},
		getCredentials: async () => ({ instanceId: 'in_1', apiKey: 'key' }),
		getNode: () => ({
			id: 'n1',
			name: 'BlindPay',
			type: 'blindPay',
			typeVersion: 1,
			parameters: {},
		}),
		getExecutionId: () => executionId,
		continueOnFail: () => continueOnFail,
		helpers: {
			async httpRequestWithAuthentication(credential: string, request: IHttpRequestOptions) {
				if (credential !== 'blindPayApi') throw new Error(`Unexpected credential ${credential}`);
				requests.push({ ...request, operation: checkAgainstApi(request) });
				return respond(request);
			},
			returnJsonArray: (data: IDataObject | IDataObject[]) =>
				(Array.isArray(data) ? data : [data]).map((json) => ({ json })),
			constructExecutionMetaData: (
				rows: Array<{ json: IDataObject }>,
				{ itemData }: { itemData: { item: number } },
			) => rows.map((row) => ({ ...row, pairedItem: itemData })),
		},
	};
	const [output] = await new BlindPay().execute.call(context as unknown as IExecuteFunctions);
	return { output, requests };
}
