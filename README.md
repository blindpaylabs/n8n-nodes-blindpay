# n8n-nodes-blindpay

The official [BlindPay](https://blindpay.com) node for [n8n](https://n8n.io). BlindPay is a stablecoin API for global payments: pay bank accounts from USDC or USDT, and receive bank payments as stablecoins.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Trigger](#trigger) · [Examples](#examples) · [Development](#development)

## Installation

In n8n, open **Settings > Community Nodes**, select **Install** and enter `@blindpay/n8n-nodes-blindpay`. See n8n's [installation guide](https://docs.n8n.io/integrations/community-nodes/installation-and-management) for other ways.

## Credentials

1. Create a free account at [app.blindpay.com](https://app.blindpay.com) and open an instance. A **development** instance simulates every payment, so start there.
2. Create an API key in the **API Keys** tab.
3. In n8n, add a **BlindPay API** credential with the API key and the instance ID (`in_...`).

A key for a **production** instance only works from the IP addresses you list when you create it. Add the public IP address of your n8n server, or the [n8n Cloud IP addresses](https://docs.n8n.io/deploy/use-n8n-cloud/configure-cloud/find-your-ip-addresses).

The key decides what n8n may do. A read-only key is enough for the Get operations. The trigger needs a key that can manage webhooks.

## Operations

| Resource | Operations |
| --- | --- |
| Customer | Get, Get Many |
| Bank Account | Get, Get Many |
| Wallet | Get, Get Balance, Get Many |
| Payout Quote | Create, Get FX Rate |
| Payout | Create, Get, Get Many |
| Payin Quote | Create |
| Payin | Create, Get, Get Many |

- **Amounts are whole cents**, in and out: `1000` is 10.00. Wallet balances are the exception, they are in whole tokens.
- **Quotes expire after 5 minutes** and work once.
- **On a production instance, Create a Payout moves real money.** If n8n retries a failed Create step in the same run, BlindPay does not pay twice: the node sends an idempotency key for each quote and run.
- Add customers, bank accounts and wallets in the [dashboard](https://app.blindpay.com) or with the [API](https://blindpay.com/docs).

## Trigger

**BlindPay Trigger** starts a workflow on [any BlindPay event](https://blindpay.com/docs/learn/webhooks-events). It registers the webhook when you activate the workflow, removes it when you deactivate it, and refuses calls without a valid signature.

A payout that fails sends **Payout Updated**, not Payout Finished. Select both to follow every result.

## Examples

**Pay a supplier in Brazil by Pix**

1. BlindPay: *Create a payout quote* with the supplier's bank account, `USDC` on `base` and the amount in cents.
2. IF: continue only when the fee and the rate in the quote are acceptable.
3. BlindPay: *Create a payout* with the quote ID `{{ $json.id }}` and your wallet ID.

**Tell the finance channel when a payment arrives**

1. BlindPay Trigger: *Payin Finished*.
2. Slack: send `{{ $json.id }}: {{ $json.status }}`.

On a development instance, use the `USDB` token on a test network. A quote for `66600` makes the payment fail and `77700` makes it refunded, so you can test both paths.

## Compatibility

Built with version 1 of the n8n nodes API. The package has no runtime dependencies.

## Development

```bash
npm install
npm run dev    # starts n8n with this node loaded
npm test       # checks every request against the BlindPay OpenAPI spec
npm run lint
```

`test/api-contract.json` is the part of the [OpenAPI spec](https://api.blindpay.com/doc) that the node uses.

## Resources

- [BlindPay documentation](https://blindpay.com/docs)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)

## License

[MIT](LICENSE)
