import { json } from './http.mjs';

const plans = new Map([
  ['batch', ['month',300]], ['batch-annual',['year',3000]],
  ['studio',['month',500]], ['studio-annual',['year',5000]],
]);
const live = env => Number(env.SHIPSITE_ENVIRONMENT === 'production');
const id = value => value?.id ?? value;
const accepted = { received:true };

export async function prepareCheckout(env, buyer, customer, tier, period, prices, provider) {
  const price = prices[tier];
  const plan = plans.get(tier);
  const project = env.SHIPSITE_PROJECT_ID;
  if (!project || !buyer || !customer || !plan || period !== plan[0] || !price?.startsWith('price_')) throw Error('Invalid checkout');
  const order = crypto.randomUUID();
  const metadata = {shipsite_project_id:project, order_id:order, shipsite_tier_id:tier};
  await env.DB.prepare(`INSERT INTO stripe_orders(id,project,live,buyer,customer,tier,price,period,amount,currency)
    VALUES(?,?,?,?,?,?,?,?,?,'usd')`).bind(order,project,live(env),buyer,customer,tier,price,period,plan[1]).run();
  // All approved prices recur; Stripe excludes payment_intent_data in subscription mode.
  const session = await provider({customer,client_reference_id:order,mode:'subscription',metadata,
    subscription_data:{metadata},line_items:[{price,quantity:1}]});
  if (!session?.id) throw Error('Missing checkout session');
  await env.DB.prepare('UPDATE stripe_orders SET session=? WHERE id=?').bind(session.id,order).run();
  return session;
}

export async function currentPlan(env, buyer) {
  try {
    const row = await env.DB.prepare(`SELECT tier FROM stripe_orders o WHERE project=? AND live=? AND buyer=?
      AND EXISTS(SELECT 1 FROM stripe_effects WHERE order_id=o.id AND effect='purchase')
      AND NOT EXISTS(SELECT 1 FROM stripe_effects WHERE order_id=o.id AND (effect LIKE 'refund:%' OR effect='deleted'))
      AND COALESCE((SELECT effect FROM stripe_effects WHERE order_id=o.id AND effect LIKE 'status:%' ORDER BY created DESC,effect DESC LIMIT 1),'status:active:0') LIKE 'status:active:%'
      ORDER BY tier DESC LIMIT 1`).bind(env.SHIPSITE_PROJECT_ID,live(env),buyer).first();
    return row?.tier ?? 'free';
  } catch (err) {
    if (/no such table: stripe_orders/.test(err.message)) return 'free';
    throw err;
  }
}

async function signed(raw, header, secret) {
  const parts = header.split(',').map(s => s.trim());
  const time = parts.find(p => p.startsWith('t='))?.slice(2);
  if (!/^\d+$/.test(time) || Math.abs(Date.now()/1000 - Number(time)) > 300) return false;
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', bytes.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['verify']);
  for (const part of parts) {
    if (!/^v1=[a-f0-9]{64}$/i.test(part)) continue;
    const signature = Uint8Array.from(part.slice(3).match(/../g), hex => parseInt(hex,16));
    if (await crypto.subtle.verify('HMAC',key,signature,bytes.encode(`${time}.${raw}`))) return true;
  }
  return false;
}

export async function webhook(request, env) {
  const raw = await request.text();
  const header = request.headers.get('Stripe-Signature') || '';
  const secret = env.STRIPE_WEBHOOK_SECRET;
  // Signature first, always. A missing or mismatched signature is a refusal
  // (400), including when the signing secret is not bound yet: 503 would make
  // the provider retry a request this site has already rejected.
  if (!header || !secret || !await signed(raw, header, secret)) {
    return json({error:'invalid_signature'},400);
  }
  let event;
  try { event = JSON.parse(raw); } catch { return json({error:'invalid_event'},400); }
  try {
    if (await fulfillStripeEvent(event,env)) return json(accepted);
  } catch { /* retry on storage failures */ }
  return json({error:'not_fulfilled'},503);
}

// Both ingress paths authenticate before calling this function. A purchase
// and its subscription binding are committed together, never on redirect.
export async function fulfillStripeEvent(event, env) {
  const {type, created, data} = event;
  const object = data?.object;
  const project = env.SHIPSITE_PROJECT_ID;
  if (!project || !event.id || !object?.id || !Number.isInteger(created)) return false;
  if (event.livemode !== Boolean(live(env)) || (object.livemode != null && object.livemode !== event.livemode)) return false;
  const checkout = type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded';
  const lifecycle = /^customer\.subscription\.(created|updated|deleted)$/.test(type);
  const invoice = type === 'invoice.paid';
  const refund = ['charge.refunded','refund.created','refund.updated'].includes(type);
  if (!checkout && !lifecycle && !invoice && !refund) return accepted;
  const details = object.parent?.subscription_details ?? object.subscription_details;
  const tags = [object.metadata, details?.metadata].filter(Boolean);
  if (tags.some(m => m.shipsite_project_id && m.shipsite_project_id !== project)) return accepted;
  const references = tags.flatMap(m => [m.order_id,m.shipsite_order_id,m.shipsite_local_order]).filter(Boolean);
  const sub = lifecycle ? object.id : id(object.subscription ?? details?.subscription);
  const intent = id(object.payment_intent ?? object.subscription?.latest_invoice?.payment_intent);
  const db = env.DB;
  const order = await db.prepare(`SELECT * FROM stripe_orders WHERE project=? AND live=? AND
    (id=? OR session=? OR subscription=? OR intent=? OR id IN (SELECT order_id FROM stripe_effects WHERE intent=?)) LIMIT 1`)
    .bind(project, live(env), references[0] ?? null, checkout ? object.id : null, sub ?? null, intent ?? null, intent ?? null).first();
  if (!order) return tags.some(m => m.shipsite_project_id === project) ? false : accepted;
  const plan = plans.get(order.tier);
  if (!order.session || !plan || plan[0] !== order.period || plan[1] !== order.amount || order.currency !== 'usd' ||
      references.some(ref => ref !== order.id) || tags.some(m => m.shipsite_tier_id && m.shipsite_tier_id !== order.tier) ||
      (object.customer || !refund) && id(object.customer) !== order.customer) return false;
  const effects = [];
  if (refund) {
    if (!intent || object.currency !== order.currency) return false;
    if (intent !== order.intent && !await db.prepare('SELECT 1 FROM stripe_effects WHERE order_id=? AND intent=? AND effect LIKE ?').bind(order.id,intent,'renewal:%').first()) return false;
    const refunds = type === 'charge.refunded' ? object.refunds?.data : [object];
    if (!refunds?.length) return false;
    for (const r of refunds) {
      if (r.status !== 'succeeded') continue;
      if (!r.id || !Number.isInteger(r.amount) || r.amount <= 0 || r.amount > order.amount || r.currency !== order.currency || (r.payment_intent && id(r.payment_intent) !== intent)) return false;
      effects.push([`refund:${r.id}`,r.amount]);
    }
  } else {
    if (!sub || (order.subscription && order.subscription !== sub)) return false;
    const items = (checkout ? object.line_items : lifecycle ? object.items : object.lines)?.data;
    const item = items?.[0];
    const price = item?.price ?? item?.pricing?.price_details?.price;
    if (items && (items.length !== 1 || id(price) !== order.price || item.quantity !== 1 ||
        (price.currency && price.currency !== order.currency) || (price.unit_amount != null && price.unit_amount !== order.amount) ||
        (price.recurring && price.recurring.interval !== order.period))) return false;
    if (checkout) {
      if (object.id !== order.session || object.mode !== 'subscription' || object.client_reference_id !== order.id ||
          object.metadata?.shipsite_project_id !== project || object.metadata.shipsite_tier_id !== order.tier || !references.length ||
          object.currency !== order.currency || object.amount_total !== order.amount || object.total_details?.amount_discount) return false;
      if (object.payment_status !== 'paid') return accepted;
      effects.push(['purchase',order.amount]);
    } else if (lifecycle) {
      if (!order.subscription || !item || !object.status) return false;
      effects.push([type.endsWith('.deleted') ? 'deleted' : `status:${object.status}:${created}`,0]);
    } else {
      if (object.billing_reason !== 'subscription_cycle') return accepted;
      if (!order.subscription || !item || object.status !== 'paid' || object.currency !== order.currency || object.amount_paid !== order.amount) return false;
      effects.push([`renewal:${object.id}`,order.amount]);
    }
  }
  if (!effects.length) return accepted;
  const statements = effects.map(([effect,amount],i) => db.prepare(`INSERT INTO stripe_effects(event,order_id,effect,created,amount,intent)
    SELECT ?,id,?,?,?,? FROM stripe_orders WHERE id=? AND (subscription IS NULL OR subscription=?)
    ON CONFLICT DO NOTHING`).bind(i ? `${event.id}:${i}` : event.id,effect,created,amount,intent ?? null,order.id,refund ? order.subscription : sub));
  if (checkout) statements.push(db.prepare(`UPDATE stripe_orders SET subscription=?,intent=? WHERE id=? AND subscription IS NULL
    AND EXISTS(SELECT 1 FROM stripe_effects WHERE event=? AND order_id=? AND effect='purchase')`).bind(sub,intent ?? null,order.id,event.id,order.id));
  const results = await db.batch(statements);
  if (results.some(r => !r.success)) return false;
  return accepted;
}

export function catalog(env) {
  const production = env.SHIPSITE_ENVIRONMENT === 'production';
  const key = production ? env.PAYMENT_SECRET_KEY : env.PAYMENT_TEST_SECRET_KEY;
  const mode = production ? 'live' : 'test';
  const keysBound = !!key && new RegExp(`^[sr]k_${mode}_`).test(key);
  const products = ['prod_VkN9dYbQkDybFL','prod_VkN9xqDskwETEW',...(production ? ['prod_VsaCUKTyMDoNzH','prod_VsaCZkdLdQtHqk'] : ['prod_VsaCg3N2qT1NNf','prod_VsaC2cLls9ISwA'])];
  const prices = production ? {
    batch:'price_1UkFoOFFhX6zCE3HZcYAmmlv', 'batch-annual':'price_1Uqp2DFFhX6zCE3HFqtJZTQd',
    studio:'price_1UkFoNFFhX6zCE3HPOBsUreF', 'studio-annual':'price_1Uqp2DFFhX6zCE3HQql7m61P'
  } : {
    batch:'price_1Uqp2AFbBTgBQqABQh8WWi2e', 'batch-annual':'price_1Uqp2BFbBTgBQqAB0yEEmGrt',
    studio:'price_1Uqp2BFbBTgBQqABOWwsZBkO', 'studio-annual':'price_1Uqp2CFbBTgBQqABVbhfeC2d'
  };
  return { key, prices, status:{keysBound,mode:keysBound ? mode : 'setup',ready:keysBound && !!env.SHIPSITE_PROJECT_ID && !!env.DB,project:env.SHIPSITE_PROJECT_ID,products} };
}

async function stripe(env,path,fields) {
  const key = live(env) ? env.PAYMENT_SECRET_KEY : env.PAYMENT_TEST_SECRET_KEY;
  const response = await fetch('https://api.stripe.com/v1/'+path,{
    headers:{Authorization:`Bearer ${key}`,'Stripe-Version':'2024-06-20'},
    method:fields?'POST':'GET',body:fields?new URLSearchParams(fields):undefined
  });
  if (!response.ok) throw Error('Stripe request failed');
  return response.json();
}

async function latestCustomer(env, buyer) {
  const order = await env.DB.prepare(`SELECT customer FROM stripe_orders
    WHERE project=? AND live=? AND buyer=? AND customer IS NOT NULL
    ORDER BY rowid DESC LIMIT 1`).bind(env.SHIPSITE_PROJECT_ID,live(env),buyer).first();
  return order?.customer;
}

export async function openPortal(env, buyer, origin) {
  const customer = await latestCustomer(env,buyer);
  if (!customer) return Response.redirect(origin+'/pricing/#manage',303);
  if (!catalog(env).status.keysBound) return json({error:'payments_unavailable'},503);
  try {
    const session = await stripe(env,'billing_portal/sessions',{customer,return_url:origin+'/pricing/'});
    return new Response(null,{status:303,headers:{Location:new URL(session.url).href,'Cache-Control':'no-store'}});
  } catch {
    return json({error:'portal_unavailable'},502);
  }
}

export async function startPayment(env,buyer,email,tier,origin,prices) {
  if (!plans.has(tier)) return json({error:'unknown_plan'},400);
  // A later abandoned checkout must not hide an existing subscription in the portal.
  const customer = await latestCustomer(env,buyer) || (await stripe(env,'customers',{email,'metadata[shipsite_project_id]':env.SHIPSITE_PROJECT_ID})).id;
  const session = await prepareCheckout(env,buyer,customer,tier,plans.get(tier)[0],prices,async params=>{
    const fields = {customer,mode:params.mode,client_reference_id:params.client_reference_id,
      'line_items[0][price]':prices[tier],'line_items[0][quantity]':'1',
      success_url:origin+'/api/pay/return?session={CHECKOUT_SESSION_ID}',cancel_url:origin+'/pricing/'};
    for(const [key,value] of Object.entries(params.metadata)) {
      fields[`metadata[${key}]`]=value;
      fields[`subscription_data[metadata][${key}]`]=value;
    }
    return stripe(env,'checkout/sessions',fields);
  });
  return Response.redirect(session.url,303);
}

export async function refreshPayment(env,buyer,session) {
  const orders = await env.DB.prepare(`SELECT * FROM stripe_orders WHERE buyer=? AND project=? AND live=? AND session IS NOT NULL
    AND (? IS NULL OR session=?) AND NOT EXISTS(SELECT 1 FROM stripe_effects WHERE order_id=stripe_orders.id AND effect='purchase') ORDER BY rowid DESC LIMIT 3`)
    .bind(buyer,env.SHIPSITE_PROJECT_ID,live(env),session,session).all();
  for(const row of orders.results) {
    const s = await stripe(env,`checkout/sessions/${encodeURIComponent(row.session)}?expand[]=line_items&expand[]=subscription.latest_invoice.payment_intent`);
    const invoice = s.subscription?.latest_invoice;
    if(s.id!==row.session || s.status!=='complete' || s.payment_status!=='paid' || s.subscription.status!=='active' ||
       s.client_reference_id!==row.id || s.metadata?.shipsite_project_id!==row.project || s.metadata.order_id!==row.id || s.metadata.shipsite_tier_id!==row.tier ||
       s.total_details?.amount_discount!==0 || invoice?.amount_paid!==row.amount || invoice.payment_intent?.status!=='succeeded' ||
       s.line_items?.data?.[0]?.price?.id!==row.price) continue;
    await fulfillStripeEvent({type:'checkout.session.completed',id:'verified_'+s.id,created:s.created,livemode:s.livemode,
      data:{object:{...s,payment_intent:invoice.payment_intent.id}}},env);
  }
}
