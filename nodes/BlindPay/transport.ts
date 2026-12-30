import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
} from 'n8n-workflow';

const BASE_URL = 'https://api.blindpay.com/v1';

/** The page sizes that the BlindPay API accepts. Any other value is refused. */
const PAGE_SIZES = [10, 50, 100, 200, 500, 1000];

type RequestContext = IExecuteFunctions | IHookFunctions;

interface RequestOptions {
	body?: IDataObject;
	qs?: IDataObject;
	idempotencyKey?: string;
}

/** Calls an endpoint of the instance that the credential belongs to. */
export async function blindPayRequest<T = IDataObject>(
	context: RequestContext,
	method: IHttpRequestMethods,
	path: string,
	{ body, qs, idempotencyKey }: RequestOptions = {},
): Promise<T> {
	const { instanceId } = await context.getCredentials<{ instanceId: string }>('blindPayApi');

	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}/instances/${encodeURIComponent(instanceId)}${path}`,
		json: true,
	};
	if (body) options.body = body;
	if (qs && Object.keys(qs).length > 0) options.qs = qs;
	if (idempotencyKey) options.headers = { 'Idempotency-Key': idempotencyKey };

	return await context.helpers.httpRequestWithAuthentication.call(context, 'blindPayApi', options);
}

interface Page {
	data: IDataObject[];
	pagination: { has_more: boolean; next_page: string | null };
}

export function pageSizeFor(limit: number): number {
	return PAGE_SIZES.find((size) => size >= limit) ?? PAGE_SIZES[PAGE_SIZES.length - 1];
}

/** Walks the pages of a list endpoint until it has `limit` rows, or every row when there is no limit. */
export async function blindPayRequestAllItems(
	context: RequestContext,
	path: string,
	filters: IDataObject,
	limit?: number,
): Promise<IDataObject[]> {
	const rows: IDataObject[] = [];
	let cursor: string | null = null;

	do {
		const missing = limit === undefined ? 200 : limit - rows.length;
		const qs: IDataObject = { ...filters, limit: String(pageSizeFor(missing)) };
		if (cursor) qs.starting_after = cursor;

		const page: Page = await blindPayRequest<Page>(context, 'GET', path, { qs });
		rows.push(...page.data);
		cursor = page.pagination.has_more ? page.pagination.next_page : null;
	} while (cursor && (limit === undefined || rows.length < limit));

	return limit === undefined ? rows : rows.slice(0, limit);
}
