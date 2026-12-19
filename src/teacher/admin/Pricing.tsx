import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useStore} from '../../data/store';
import type {Price, Pricing as PricingT, Tier} from '../../data/types';
import {PlusIcon, TagIcon} from '../../shared/icons';
import {money} from './Affiliates';

const models: {value: PricingT['model']; label: string; description: string}[] = [
  {value: 'free', label: 'Free', description: 'Free to join'},
  {value: 'subscription', label: 'Subscription', description: 'Charge monthly, annual, or both'},
  {value: 'freemium', label: 'Freemium', description: 'Free to join with 1-2 paid upgrade tiers'},
  {value: 'tiers', label: 'Tiers', description: '2-3 paid tiers'},
  {value: 'onetime', label: '1-time', description: '1-time payment'},
];

export function priceText(p: Price | null): string {
  if (!p) return 'Set price';
  if (p.billing === 'once') return `${money(p.monthly ?? 0)} once`;
  const m = p.monthly != null ? `${money(p.monthly)}/month` : '';
  const a = p.annual != null ? `${money(p.annual)}/year` : '';
  return [m, a].filter(Boolean).join(' or ');
}

/**
 * How students pay, Skool style: pick a model, then set prices. Changes stay
 * a draft until Save. Prototype: no payments are taken.
 */
export function Pricing() {
  const {data, update} = useStore();
  const [draft, setDraft] = useState<PricingT>(data.pricing);
  const [priceFor, setPriceFor] = useState<'main' | Tier['id'] | null>(null);
  const [benefitFor, setBenefitFor] = useState<Tier['id'] | null>(null);
  const isSaved = JSON.stringify(draft) === JSON.stringify(data.pricing);
  const change = (recipe: (p: PricingT) => void) =>
    setDraft(prev => {
      const next = structuredClone(prev);
      recipe(next);
      return next;
    });
  const tier = (id: Tier['id']) => (p: PricingT) => p.tiers.find(t => t.id === id)!;
  const freeCount = data.students.length;
  const hasTiers = draft.model === 'freemium' || draft.model === 'tiers';

  return (
    <VStack gap={6}>
      <HStack hAlign="between" vAlign="center" gap={3}>
        <Heading level={1}>Pricing</Heading>
        <HStack gap={2}>
          <Button variant="ghost" label={draft.isClosed ? 'Open doors' : 'Close doors'} onClick={() => change(p => void (p.isClosed = !p.isClosed))} />
          <Button variant="primary" label={isSaved ? 'Saved' : 'Save'} isDisabled={isSaved} onClick={() => update(d => void (d.pricing = draft))} />
        </HStack>
      </HStack>
      {draft.isClosed && <Text color="secondary">Doors closed. Nobody new can join until you open them again.</Text>}

      <SelectableCardGroup label="Pricing model" isLabelHidden controlStyle={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(8.5rem, 1fr))'}} value={draft.model} onChange={v => change(p => void (p.model = v as PricingT['model']))}>
        {models.map(m => (
          <SelectableCard key={m.value} value={m.value} label={m.label} padding={4}>
            <VStack gap={1}>
              <Text weight="semibold">{m.label}</Text>
              <Text type="supporting" color="secondary">{m.description}</Text>
            </VStack>
          </SelectableCard>
        ))}
      </SelectableCardGroup>

      {(draft.model === 'subscription' || draft.model === 'onetime') && (
        <ClickableCard label="Set price" variant="muted" padding={4} onClick={() => setPriceFor('main')}>
          <HStack gap={3} vAlign="center">
            <Icon icon={TagIcon} />
            <Text type="large" weight="semibold">{priceText(draft.price)}</Text>
          </HStack>
        </ClickableCard>
      )}

      {hasTiers && (
        <Grid columns={{minWidth: 200, max: 3}} gap={4}>
          {draft.tiers.map(t => {
            const isFree = draft.model === 'freemium' && t.id === 'standard';
            const isOff = t.id === 'vip' && !t.isOn;
            return (
              <Card key={t.id} variant="muted" padding={5} minHeight={280}>
                <VStack gap={4}>
                  <HStack hAlign="between" vAlign="center">
                    <Text weight="semibold" color={isOff ? 'secondary' : 'primary'}>{t.name}</Text>
                    {t.id === 'vip' && <Switch label="Offer VIP" isLabelHidden value={t.isOn} onChange={on => change(p => void (tier('vip')(p).isOn = on))} />}
                  </HStack>
                  {isFree ? (
                    <HStack gap={2} vAlign="center">
                      <Icon icon={TagIcon} />
                      <Text weight="semibold">Free</Text>
                    </HStack>
                  ) : (
                    <HStack>
                      <Button variant="ghost" icon={<Icon icon={TagIcon} />} label={priceText(t.price)} isDisabled={isOff} onClick={() => setPriceFor(t.id)} />
                    </HStack>
                  )}
                  {t.benefits.length > 0 && (
                    <VStack gap={2}>
                      {t.benefits.map((b, i) => (
                        <HStack key={i} gap={2} vAlign="start">
                          <Icon icon="check" size="sm" color="accent" />
                          <StackItem size="fill">
                            <Text>{b}</Text>
                          </StackItem>
                          <IconButton variant="ghost" size="sm" label="Remove benefit" icon={<Icon icon="close" />} onClick={() => change(p => void tier(t.id)(p).benefits.splice(i, 1))} />
                        </HStack>
                      ))}
                    </VStack>
                  )}
                  <HStack>
                    <Button variant="ghost" size="sm" icon={<Icon icon={PlusIcon} />} label="Add benefit" isDisabled={isOff} onClick={() => setBenefitFor(t.id)} />
                  </HStack>
                </VStack>
              </Card>
            );
          })}
        </Grid>
      )}

      {draft.model === 'tiers' && (
        <HStack gap={3} vAlign="center" wrap="wrap">
          <Text>Current free members ({freeCount}) get</Text>
          <Selector
            label="Tier for current members"
            isLabelHidden
            value={draft.freeMembersTier}
            onChange={v => v && change(p => void (p.freeMembersTier = v as Tier['id']))}
            options={draft.tiers.filter(t => t.isOn).map(t => ({value: t.id, label: `${t.name} tier`}))}
          />
        </HStack>
      )}
      {(draft.model === 'subscription' || draft.model === 'tiers') && (
        <Switch label="7-day free trial" value={draft.hasTrial} onChange={on => change(p => void (p.hasTrial = on))} />
      )}
      <Text type="supporting" color="secondary">Prototype: no payments are taken yet. Real payments would run through Stripe.</Text>

      <SetPrice
        isOpen={priceFor != null}
        isOnce={draft.model === 'onetime' && priceFor === 'main'}
        price={priceFor === 'main' ? draft.price : priceFor ? draft.tiers.find(t => t.id === priceFor)?.price ?? null : null}
        onClose={() => setPriceFor(null)}
        onSet={price =>
          change(p => {
            if (priceFor === 'main') p.price = price;
            else if (priceFor) tier(priceFor)(p).price = price;
          })
        }
      />
      <AddBenefit isOpen={benefitFor != null} onClose={() => setBenefitFor(null)} onAdd={b => benefitFor && change(p => void tier(benefitFor)(p).benefits.push(b))} />
    </VStack>
  );
}

function SetPrice({isOpen, isOnce, price, onClose, onSet}: {isOpen: boolean; isOnce: boolean; price: Price | null; onClose: () => void; onSet: (p: Price) => void}) {
  const [billing, setBilling] = useState<Price['billing']>(price?.billing === 'once' ? 'monthly' : price?.billing ?? 'monthly');
  const [monthly, setMonthly] = useState(price?.monthly != null ? String(price.monthly) : '');
  const [annual, setAnnual] = useState(price?.annual != null ? String(price.annual) : '');
  const num = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? null : Math.max(0, Number(s)));
  const needsMonthly = isOnce || billing !== 'annual';
  const needsAnnual = !isOnce && billing !== 'monthly';
  const isValid = (!needsMonthly || num(monthly) != null) && (!needsAnnual || num(annual) != null);
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={440} padding={6} purpose="form">
      <VStack gap={5}>
        <Heading level={2}>Set price</Heading>
        {needsMonthly && (
          <TextInput label={isOnce ? 'Price, one payment ($)' : 'Price per month ($)'} inputMode="decimal" placeholder="0" value={monthly} onChange={setMonthly} hasAutoFocus />
        )}
        {needsAnnual && <TextInput label="Price per year ($)" inputMode="decimal" placeholder="0" value={annual} onChange={setAnnual} />}
        <Text type="supporting" color="secondary">Prices are in USD. Payouts would arrive in your local currency.</Text>
        {!isOnce && (
          <RadioList label="Billing" isLabelHidden value={billing} onChange={v => setBilling(v as Price['billing'])}>
            <RadioListItem value="monthly" label="Monthly only" />
            <RadioListItem value="both" label="Monthly and annual" />
            <RadioListItem value="annual" label="Annual only" />
          </RadioList>
        )}
        <HStack hAlign="end" gap={2}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            label="Set"
            isDisabled={!isValid}
            onClick={() => {
              onSet({billing: isOnce ? 'once' : billing, monthly: needsMonthly ? num(monthly) : null, annual: needsAnnual ? num(annual) : null});
              onClose();
            }}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}

function AddBenefit({isOpen, onClose, onAdd}: {isOpen: boolean; onClose: () => void; onAdd: (b: string) => void}) {
  const [text, setText] = useState('');
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={440} padding={6} purpose="form">
      <VStack gap={4}>
        <Heading level={2}>Add benefit</Heading>
        <TextArea label="Benefit" value={text} onChange={setText} rows={3} maxLength={88} hasAutoFocus />
        <Text type="supporting" color="secondary" justify="end">{text.length} / 88</Text>
        <HStack hAlign="end" gap={2}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            label="Add"
            isDisabled={!text.trim()}
            onClick={() => {
              onAdd(text.trim());
              setText('');
              onClose();
            }}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}
