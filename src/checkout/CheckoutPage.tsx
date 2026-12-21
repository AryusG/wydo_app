import {useEffect, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Confetti} from '../guide/Confetti';
import {Guide} from '../guide/Guide';
import '../guide/motion.css';
import {Logo} from '../shared/Logo';
import {recordStripePayment} from '../data/store';
import {EXTRAS, extraLabel, PLANS, type CatalogPlan} from '../payments/catalog';
import {checkoutStatus, isStripeTestMode, startCheckout, type CheckoutStatus} from '../payments/stripe';

/*
 * The public checkout page (/checkout). Families pick a plan or an extra and
 * pay on Stripe's own page. Stripe sends them back here with a session id,
 * and we ask the server what was paid.
 *
 * Links from the admin carry ?plan=…&student=…&email=… to preselect.
 */

const gbp = (pence: number) => (pence / 100).toLocaleString('en-GB', {style: 'currency', currency: 'GBP', maximumFractionDigits: pence % 100 ? 2 : 0});
const pounds = (n: number) => gbp(n * 100);

export function planPrice(p: CatalogPlan): {today: string; then: string} {
  if (p.upfront > 0 && p.monthly != null) return {today: `${pounds(p.upfront)} today`, then: `covers ${p.upfrontMonths} months, then ${pounds(p.monthly)}/month`};
  if (p.upfront > 0) return {today: `${pounds(p.upfront)} once`, then: `${p.upfrontMonths} months of access`};
  return {today: `${pounds(p.monthly ?? 0)}/month`, then: 'cancel any time'};
}

export function CheckoutPage() {
  const q = new URLSearchParams(window.location.search);
  const sessionId = q.get('session_id');
  const wanted = q.get('plan');
  const studentId = q.get('student') ?? undefined;
  const [email, setEmail] = useState(q.get('email') ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(q.get('cancelled') ? 'Checkout was cancelled. Nothing was charged.' : null);
  const [result, setResult] = useState<CheckoutStatus | null>(null);
  const [isChecking, setIsChecking] = useState(!!sessionId);

  useEffect(() => {
    if (!sessionId) return;
    checkoutStatus(sessionId)
      .then(s => {
        setResult(s);
        if (s.status === 'complete') recordStripePayment({studentId: s.studentId, item: s.item, itemId: s.itemId, amount: s.amountTotal / 100, sessionId: s.id});
      })
      .catch(e => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setIsChecking(false));
  }, [sessionId]);

  const pay = async (item: 'plan' | 'extra', id: string) => {
    setBusy(id);
    setError(null);
    try {
      window.location.assign(await startCheckout({item, id, email: email.trim() || undefined, studentId}));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  };

  const isPaid = result?.status === 'complete';
  const plans = wanted && PLANS.some(p => p.id === wanted) ? [...PLANS].sort((a, b) => (a.id === wanted ? -1 : b.id === wanted ? 1 : 0)) : PLANS;

  const line = isChecking
    ? 'Checking with the bank…'
    : isPaid
      ? "You're in! I can't wait to hear you play."
      : result
        ? "That payment didn't go through. Want to try again?"
        : 'Pick how you want to learn. You can change plans later.';

  return (
    <Stack direction="vertical" hAlign="center" paddingInline={4} paddingBlock={6}>
      <Stack width="100%" maxWidth={880}>
        <VStack gap={6}>
          <HStack hAlign="between" vAlign="center">
            <Logo height={36} />
            {isStripeTestMode && <Text type="supporting" color="secondary">Test mode</Text>}
          </HStack>

          {isPaid && <Confetti />}
          <Guide line={line} mood={isPaid ? 'proud' : result ? 'believe' : 'wave'} />

          {isStripeTestMode && !isPaid && (
            <Banner
              status="info"
              title="Test payments only"
              description="No real money moves. Pay with card 4242 4242 4242 4242, any future date, any CVC and any postcode. Use 4000 0000 0000 0002 to see a declined card."
              collapsible={false}
            />
          )}
          {error && <Banner status="error" title={error} collapsible={false} isDismissable onDismiss={() => setError(null)} />}

          {result && (
            <Card padding={5} elevation="low">
              <VStack gap={3}>
                <Heading level={2}>{isPaid ? 'Payment received' : 'Not paid yet'}</Heading>
                <List edge="flush">
                  <Item label="For" description={result.name} />
                  <Item label={result.mode === 'subscription' ? 'Paid today' : 'Paid'} description={gbp(result.amountTotal)} />
                  {result.email && <Item label="Receipt to" description={result.email} />}
                  {result.subscription && (
                    <Item
                      label="Monthly payments"
                      description={result.subscription.trialEnd ? `Start ${new Date(result.subscription.trialEnd * 1000).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'})}` : 'Started today'}
                    />
                  )}
                </List>
                <HStack gap={2}>
                  <Button variant="primary" label="Go to the app" href="/" />
                  <Button variant="ghost" label="Buy something else" href="/checkout" />
                </HStack>
              </VStack>
            </Card>
          )}

          {!result && !isChecking && (
            <>
              <VStack gap={2}>
                <Heading level={1}>Choose your plan</Heading>
                <Text color="secondary">Prices in pounds. You pay on Stripe's secure page.</Text>
              </VStack>
              <Stack maxWidth={420}>
                <TextInput label="Email for the receipt" type="email" autoComplete="email" value={email} onChange={setEmail} />
              </Stack>
              <Grid columns={{minWidth: 240, max: 3}} gap={4}>
                {plans.map(p => {
                  const price = planPrice(p);
                  return (
                    <Card key={p.id} padding={5} elevation={p.id === wanted ? 'med' : 'low'}>
                      <VStack gap={4}>
                        <VStack gap={1}>
                          <Heading level={3}>{p.name}</Heading>
                          <Text color="secondary">{p.summary}</Text>
                        </VStack>
                        <VStack gap={0}>
                          <Heading level={2}>{price.today}</Heading>
                          <Text type="supporting" color="secondary">{price.then}</Text>
                        </VStack>
                        <Text type="supporting">{p.freeSessions === 1 ? 'Includes a free 1:1 starter session' : `Includes ${p.freeSessions} free 1:1 sessions`}</Text>
                        <Button
                          variant={p.id === wanted || (!wanted && p === plans[0]) ? 'primary' : 'secondary'}
                          label={busy === p.id ? 'Opening Stripe…' : `Choose ${p.name}`}
                          isDisabled={busy != null}
                          onClick={() => void pay('plan', p.id)}
                        />
                      </VStack>
                    </Card>
                  );
                })}
              </Grid>

              <VStack gap={3}>
                <Heading level={2}>Extras</Heading>
                <Text color="secondary">Want more help? Book a 1:1 or send a video for review.</Text>
                <List edge="flush">
                  {EXTRAS.map(e => (
                    <Item
                      key={e.id}
                      label={extraLabel(e)}
                      description={pounds(e.price)}
                      endContent={<Button size="sm" label={busy === e.id ? 'Opening…' : 'Buy'} isDisabled={busy != null} onClick={() => void pay('extra', e.id)} />}
                    />
                  ))}
                </List>
              </VStack>
            </>
          )}
        </VStack>
      </Stack>
    </Stack>
  );
}
