# RFC: Webhooks for order events

**Author:** Platform team · **Status:** Open for comments · **Decision:** end of sprint 14

Partners find out about order changes by polling our API. This RFC proposes pushing those changes to them as signed webhooks instead.

---

## TL;DR

- Partners poll `GET /orders` every minute, and 97% of those requests return nothing new.
- We'll send signed `order.*` events to an HTTPS endpoint each partner registers, retrying for up to 24 hours.
- Polling keeps working for at least 12 months, so nobody has to migrate on day one.

Reviewers: the parts that most need scrutiny are the [delivery guarantees](#slide-7) and the [rollout plan](#slide-10).

---

## Why change anything?

- Polling is our largest single source of API traffic, and almost all of it is wasted.
- Partners still notice changes late: a cancellation can take minutes to reach a warehouse.
- Every partner writes the same diffing logic, each with its own bugs.

> "We poll every 60 seconds and still ship orders that were cancelled a minute earlier."
>
> Integration lead at one of our three largest partners

---

## The numbers

Measured over the last 30 days:

| Metric                          |   Today | With webhooks (estimate) |
| ------------------------------- | ------: | -----------------------: |
| Order API requests per day      |    41 M |                      2 M |
| Requests that return no changes |     97% |                      n/a |
| Median time to notice a change  |    34 s |                    < 2 s |
| Slowest 1% to notice a change   | 3.5 min |                     15 s |

---

## Proposal

- Partners register one HTTPS endpoint per environment in the developer dashboard.
- We send `order.created`, `order.updated` and `order.cancelled` events as JSON.
- Every request is signed with a secret unique to the endpoint, so partners can check it came from us.
- Failed deliveries are retried with backoff for 24 hours. After that the endpoint is paused and its owner is emailed.
- A delivery log in the dashboard shows every attempt, with a button to resend.

---

## How it works

![Diagram: the orders service writes events to an outbox table, a relay moves them to a queue, and delivery workers send them to partner endpoints](https://placehold.co/1200x500?text=Architecture+diagram)

1. The orders service writes each event to an outbox table, in the same transaction as the change.
2. A relay moves new outbox rows onto the delivery queue.
3. Delivery workers sign each event, send it to the partner, and schedule a retry if that fails.

---

## Delivery guarantees

- **At least once.** An event can arrive more than once, so partners should ignore an `id` they've already seen.
- **In order for each order.** Events about the same order arrive in sequence; events about different orders may not.
- **Retries** after 1 min, 5 min, 30 min, 2 h, 6 h and 24 h. Anything but a 2xx response within 10 seconds counts as a failure.
- **Nothing lost silently.** An event leaves the outbox only once it's safely on the queue.

---

## Payload and signature

```json
{
  "id": "evt_01JD8Q4M7X",
  "type": "order.cancelled",
  "created_at": "2026-11-30T14:05:12Z",
  "data": { "order_id": "ord_88213", "reason": "customer_request" }
}
```

The `Webhook-Signature` header holds an HMAC-SHA256 of the raw request body, keyed with the endpoint's secret. Our SDKs check it in one line, and the docs show how to do it by hand.

---

## Alternatives considered

- **Keep polling, add an `updated_since` filter.** Roughly halves the traffic but keeps the minutes of delay.
- **Long polling or server-sent events.** Partners would have to hold connections open, which most of their serverless platforms can't do.
- **A managed event stream for each partner.** Powerful, but far too heavy for the small partners who make up most of the list.

---

## Rollout and open questions

1. **Beta** with three partners for two weeks, behind a feature flag.
2. **General availability** once the delivery log and docs are ready.
3. **Polling** stays supported for at least 12 months after that.

Still open:

- Should partners be able to subscribe to individual event types, or always receive all three?
- Are 24 hours of retries enough for partners with weekend maintenance windows?
