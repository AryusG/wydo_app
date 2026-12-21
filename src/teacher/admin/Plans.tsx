import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useStore} from '../../data/store';
import {draftSales, extraText, planPriceText, pounds, salesOf, type Extra, type Plan} from '../../data/sales';

const toNum = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? 0 : Math.max(0, Math.round(Number(s))));

/**
 * The plans a sales rep sells, and extras priced plainly (no credits).
 * A plan can be a one-off payment that rolls into a monthly subscription.
 * Prototype: no payments are taken. Saves as you type.
 */
export function Plans() {
  const {data, update} = useStore();
  const sales = salesOf(data);
  const changePlan = (id: string, patch: Partial<Plan>) =>
    update(draft => {
      const p = draftSales(draft).plans.find(x => x.id === id);
      if (p) Object.assign(p, patch);
    });
  const changeExtra = (id: string, patch: Partial<Extra>) =>
    update(draft => {
      const e = draftSales(draft).extras.find(x => x.id === id);
      if (e) Object.assign(e, patch);
    });

  return (
    <VStack gap={8}>
      <VStack gap={1}>
        <Heading level={1}>Plans and extras</Heading>
        <Text color="secondary">What a sales rep can offer. Prices in pounds. Changes save as you type.</Text>
      </VStack>

      <Grid columns={{minWidth: 240, max: 3}} gap={4}>
        {sales.plans.map(p => (
          <Card key={p.id} variant="muted" padding={5}>
            <VStack gap={4}>
              <HStack hAlign="between" vAlign="center" gap={2}>
                <StackItem size="fill">
                  <TextInput label="Plan name" isLabelHidden value={p.name} onChange={v => changePlan(p.id, {name: v})} />
                </StackItem>
                <Switch label="Offer this plan" isLabelHidden value={p.isOn} onChange={on => changePlan(p.id, {isOn: on})} />
              </HStack>
              <Text weight="semibold" color={p.isOn ? 'accent' : 'secondary'}>{planPriceText(p)}</Text>
              <HStack gap={3}>
                <StackItem size="fill">
                  <TextInput label="Up front (£)" inputMode="numeric" value={String(p.upfront)} onChange={v => changePlan(p.id, {upfront: toNum(v)})} />
                </StackItem>
                <StackItem size="fill">
                  <TextInput label="Months" inputMode="numeric" value={String(p.upfrontMonths)} isDisabled={p.upfront === 0} onChange={v => changePlan(p.id, {upfrontMonths: toNum(v)})} />
                </StackItem>
              </HStack>
              <HStack gap={3} vAlign="end">
                <StackItem size="fill">
                  <TextInput
                    label="Then (£/mo)"
                    inputMode="numeric"
                    value={p.monthly == null ? '' : String(p.monthly)}
                    placeholder="None"
                    description={p.monthly == null ? 'Access ends' : undefined}
                    onChange={v => changePlan(p.id, {monthly: v.trim() === '' ? null : toNum(v)})}
                  />
                </StackItem>
                <StackItem size="fill">
                  <TextInput label="Free 1:1s" inputMode="numeric" value={String(p.freeSessions)} onChange={v => changePlan(p.id, {freeSessions: toNum(v)})} />
                </StackItem>
              </HStack>
              <TextInput label="What it is" value={p.summary} onChange={v => changePlan(p.id, {summary: v})} />
            </VStack>
          </Card>
        ))}
      </Grid>

      <VStack gap={3}>
        <Heading level={2}>Extras</Heading>
        <Text color="secondary">Students and parents buy these from the app when they want more help. One clear price each.</Text>
        <List edge="flush">
          {sales.extras.map(e => (
            <Item
              key={e.id}
              label={extraText(e)}
              description={pounds(e.price)}
              endContent={
                <TextInput label={`Price for ${extraText(e)} (£)`} isLabelHidden width={96} inputMode="numeric" value={String(e.price)} onChange={v => changeExtra(e.id, {price: toNum(v)})} />
              }
            />
          ))}
        </List>
      </VStack>

      <VStack gap={3}>
        <Heading level={2}>Rewards</Heading>
        <Switch
          label="Free video review for every stage passed"
          description="A thank-you for good work, not points to spend. Shows up in their Extra help."
          value={sales.hasStageReward}
          onChange={on => update(draft => void (draftSales(draft).hasStageReward = on))}
        />
      </VStack>

      <Text type="supporting" color="secondary">Checkout (/checkout) charges through Stripe in test mode, using the price list in src/payments/catalog.ts. Changing a price here doesn't change what Stripe charges yet.</Text>
    </VStack>
  );
}
