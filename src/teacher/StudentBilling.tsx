import {useMemo, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {findStudent} from '../data/access';
import {newId, useStore} from '../data/store';
import {
  ageFrom, CHECKOUT_URL, draftSales, dueToday, enrolmentOf, localTimeIn, nextPaymentAt, planPriceText, pounds, salesOf, timeZones,
  type Enrolment,
} from '../data/sales';
import type {Student} from '../data/types';
import {timeAgo} from '../shared/format';
import {CopyButton} from './admin/Invite';
import {PayOnCall} from './admin/Enrol';
import {ConfirmChange, type PendingChange} from './ConfirmChange';

const day = (ms: number) => new Date(ms).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'});

type Status = {label: string; variant: 'success' | 'warning' | 'neutral'; detail: string};

function statusOf(e: Enrolment): Status {
  if (e.cancelledAt) return {label: 'Cancelled', variant: 'neutral', detail: `Stopped ${day(e.cancelledAt)}. No more payments.`};
  if (e.status === 'paid') return {label: 'Paid', variant: 'success', detail: `Paid ${day(e.paidAt ?? e.createdAt)}${e.method === 'phone' ? ' on the call' : ''}.`};
  if (e.method === 'phone') return {label: 'Waiting to pay', variant: 'warning', detail: 'Nothing sent yet. Take payment on a call, or add an email in Contact to send a checkout link.'};
  const what = e.method === 'invite' ? 'Invite' : 'Checkout link';
  const sent = e.resentAt ? `sent again ${timeAgo(e.resentAt)}` : `sent ${timeAgo(e.createdAt)}`;
  return {label: 'Waiting to pay', variant: 'warning', detail: `${what} ${sent} to ${e.sentTo}.`};
}

/**
 * Where a student stands with money: their plan, whether they've paid, and
 * what to do about it. Prototype: nothing is emailed or charged.
 */
export function StudentBilling({studentId}: {studentId: string}) {
  const {data, update} = useStore();
  const student = findStudent(data, studentId);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [planChoice, setPlanChoice] = useState<string | null>(null);
  if (!student) return null;

  const sales = salesOf(data);
  const enrolment = enrolmentOf(data, student.id);
  const plan = sales.plans.find(p => p.id === enrolment?.planId);
  const payer = student.parent?.email || student.email || '';
  const history = [
    ...sales.enrolments
      .filter(e => e.studentId === student.id && e.status === 'paid')
      .map(e => {
        const p = sales.plans.find(x => x.id === e.planId);
        return {id: e.id, label: p ? `${p.name}, first payment` : 'Plan payment', amount: p ? dueToday(p) : 0, at: e.paidAt ?? e.createdAt};
      }),
    ...sales.purchases
      .filter(x => x.studentId === student.id)
      .map(x => {
        const extra = sales.extras.find(e => e.id === x.extraId);
        return {id: x.id, label: extra ? `${extra.name}, ${extra.minutes} min` : 'Extra', amount: x.isFree ? 0 : x.price, at: x.createdAt};
      }),
  ].sort((a, b) => b.at - a.at);

  const editEnrolment = (recipe: (e: Enrolment) => void) =>
    update(draft => {
      const found = draftSales(draft).enrolments.find(x => x.id === enrolment?.id);
      if (found) recipe(found);
    });

  const startPlan = (planId: string, isChange: boolean) => {
    const next = sales.plans.find(p => p.id === planId);
    if (!next) return;
    const change: PendingChange = {
      title: isChange ? `Move ${student.name} to ${next.name}?` : `Put ${student.name} on ${next.name}?`,
      lines: [
        ...(isChange && plan ? [`Plan: ${plan.name} → ${next.name}`] : []),
        `${planPriceText(next)}.`,
        payer ? `A new checkout link goes to ${payer}.` : 'Add an email in Contact to send the link, or take payment on a call.',
      ],
      actionLabel: isChange ? 'Change plan' : 'Start plan',
      apply: () => {
        update(draft => {
          draftSales(draft).enrolments.push({
            id: newId('en'), studentId: student.id, planId: next.id, method: payer ? 'checkout' : 'phone', status: 'waiting',
            sentTo: payer || 'Pay on a call', createdAt: Date.now(),
          });
        });
        setPlanChoice(null);
        setNote(payer ? `Checkout link for ${next.name} is ready for ${payer}.` : `${next.name} is waiting for payment.`);
      },
    };
    // Starting the first plan changes nothing yet; switching a live plan is a real change.
    return isChange ? setPending(change) : change.apply();
  };

  if (!enrolment || !plan) {
    return (
      <VStack gap={5}>
        <Text color="secondary">{student.name} isn't on a plan yet. They were added before sales, or by hand.</Text>
        <Selector
          label="Put them on a plan"
          value={planChoice ?? ''}
          placeholder="Choose a plan"
          onChange={v => setPlanChoice(v ?? null)}
          options={sales.plans.filter(p => p.isOn).map(p => ({value: p.id, label: `${p.name} · ${planPriceText(p)}`}))}
        />
        <HStack hAlign="end">
          <Button variant="primary" label="Start plan" isDisabled={!planChoice} onClick={() => planChoice && startPlan(planChoice, false)} />
        </HStack>
        {note && <Banner status="success" title={note} description="Prototype: no email was sent." collapsible={false} isDismissable onDismiss={() => setNote(null)} />}
      </VStack>
    );
  }

  const status = statusOf(enrolment);
  const isWaiting = enrolment.status === 'waiting' && !enrolment.cancelledAt;
  const isPaid = enrolment.status === 'paid' && !enrolment.cancelledAt;
  const nextAt = nextPaymentAt(plan, enrolment);
  const owed = dueToday(plan);

  return (
    <VStack gap={6}>
      <VStack gap={3}>
        <HStack gap={2} vAlign="center">
          <StatusDot variant={status.variant} label={status.label} />
          <Heading level={3}>{status.label}</Heading>
        </HStack>
        <Text color="secondary">{status.detail}</Text>
      </VStack>

      {note && <Banner status="success" title={note} description="Prototype: no email was sent and no card was charged." collapsible={false} isDismissable onDismiss={() => setNote(null)} />}

      <MetadataList>
        <MetadataListItem label="Plan">{plan.name}</MetadataListItem>
        <MetadataListItem label="Price">{planPriceText(plan)}</MetadataListItem>
        {isWaiting && <MetadataListItem label="Owed now">{pounds(owed)}</MetadataListItem>}
        {nextAt && plan.monthly != null && <MetadataListItem label="Next payment">{`${pounds(plan.monthly)} on ${day(nextAt)}`}</MetadataListItem>}
        <MetadataListItem label="Bills go to">{payer || 'No email yet'}</MetadataListItem>
      </MetadataList>

      <HStack gap={2} wrap="wrap">
        {isWaiting && (
          <>
            <Button
              variant="primary"
              size="sm"
              label={enrolment.method === 'invite' ? 'Resend invite' : 'Resend checkout link'}
              isDisabled={!payer}
              onClick={() => {
                editEnrolment(e => {
                  e.resentAt = Date.now();
                  e.sentTo = payer;
                  if (e.method === 'phone') e.method = 'checkout';
                });
                setNote(`Sent again to ${payer}.`);
              }}
            />
            <CopyButton text={`${CHECKOUT_URL}?plan=${plan.id}&student=${student.id}`} label="Copy checkout link" />
            <Button size="sm" label="Take payment on a call" onClick={() => setIsPayOpen(true)} />
            <Button
              size="sm"
              variant="ghost"
              label="Mark paid"
              onClick={() =>
                setPending({
                  title: `Mark ${student.name} as paid?`,
                  lines: [`${pounds(owed)} for ${plan.name}, paid some other way (bank transfer, cash).`],
                  actionLabel: 'Mark paid',
                  apply: () => editEnrolment(e => Object.assign(e, {status: 'paid', paidAt: Date.now()})),
                })
              }
            />
          </>
        )}
        {isPaid && payer && (
          <Button size="sm" label="Resend receipt" onClick={() => setNote(`Receipt for ${plan.name} sent again to ${payer}.`)} />
        )}
        {isPaid && plan.monthly != null && (
          <Button
            size="sm"
            variant="destructive"
            label="Cancel subscription"
            onClick={() =>
              setPending({
                title: `Cancel ${student.name}'s subscription?`,
                lines: [`No more ${pounds(plan.monthly ?? 0)} monthly payments.`, nextAt ? `Their access stays until ${day(nextAt)}.` : 'Their access stays until the paid time runs out.'],
                actionLabel: 'Cancel subscription',
                isDestructive: true,
                apply: () => editEnrolment(e => void (e.cancelledAt = Date.now())),
              })
            }
          />
        )}
      </HStack>

      <HStack gap={2} vAlign="end">
        <StackItem size="fill">
          <Selector
            label="Change plan"
            value={planChoice ?? ''}
            placeholder="Choose another plan"
            onChange={v => setPlanChoice(v ?? null)}
            options={sales.plans.filter(p => p.isOn && p.id !== plan.id).map(p => ({value: p.id, label: `${p.name} · ${planPriceText(p)}`}))}
          />
        </StackItem>
        <Button label="Change" isDisabled={!planChoice} onClick={() => planChoice && startPlan(planChoice, true)} />
      </HStack>

      <VStack gap={2}>
        <Heading level={3}>Payments</Heading>
        {history.length === 0 ? (
          <Text color="secondary">Nothing paid yet.</Text>
        ) : (
          <List edge="flush" density="compact">
            {history.map(h => (
              <Item key={h.id} label={h.label} description={day(h.at)} endContent={<Text>{h.amount === 0 ? 'Free' : pounds(h.amount)}</Text>} />
            ))}
          </List>
        )}
      </VStack>

      <PayOnCall
        isOpen={isPayOpen}
        amount={owed}
        onClose={() => setIsPayOpen(false)}
        onPaid={() => {
          setIsPayOpen(false);
          editEnrolment(e => Object.assign(e, {status: 'paid', paidAt: Date.now(), method: 'phone'}));
          setNote(`${pounds(owed)} taken for ${plan.name}.`);
        }}
      />
      <ConfirmChange change={pending} onClose={() => setPending(null)} />
    </VStack>
  );
}

type Contact = {email: string; birthYear: string; timezone: string; parentName: string; parentEmail: string; parentPhone: string; parentConsent: boolean};

function contactOf(s: Student): Contact {
  return {
    email: s.email ?? '', birthYear: s.birthYear ? String(s.birthYear) : '', timezone: s.timezone ?? 'Europe/London',
    parentName: s.parent?.name ?? '', parentEmail: s.parent?.email ?? '', parentPhone: s.parent?.phone ?? '',
    parentConsent: s.parentConsent === true,
  };
}

/** The student's and parent's details from enrolment, editable. Contact details aren't access, so no CHANGE needed. */
export function StudentContact({studentId}: {studentId: string}) {
  const {data, updateStudent} = useStore();
  const student = findStudent(data, studentId);
  const [form, setForm] = useState<Contact | null>(student ? contactOf(student) : null);
  const [isSaved, setIsSaved] = useState(false);
  const zones = useMemo(() => timeZones().map(z => ({value: z, label: z.replace(/_/g, ' ')})), []);
  if (!student || !form) return null;
  const set = (patch: Partial<Contact>) => {
    setIsSaved(false);
    setForm(f => (f ? {...f, ...patch} : f));
  };
  const isDirty = JSON.stringify(form) !== JSON.stringify(contactOf(student));
  const age = ageFrom(Number(form.birthYear) || undefined);

  return (
    <VStack gap={5}>
      <TextInput label="Student's email" description="For signing in." value={form.email} onChange={v => set({email: v})} />
      <HStack gap={4} wrap="wrap" vAlign="end">
        <StackItem size="fill">
          <TextInput label="Birth year" description={age != null ? `${age} this year` : undefined} inputMode="numeric" value={form.birthYear} onChange={v => set({birthYear: v.replace(/\D/g, '').slice(0, 4)})} />
        </StackItem>
        <StackItem size="fill">
          <Selector label="Time zone" description={`It's ${localTimeIn(form.timezone)} there now`} value={form.timezone} onChange={v => v && set({timezone: v})} options={zones} hasSearch />
        </StackItem>
      </HStack>
      <VStack gap={1}>
        <Heading level={3}>Parent or guardian</Heading>
        <Text type="supporting" color="secondary">Invites and receipts go to the parent's email when there is one.</Text>
      </VStack>
      <TextInput label="Name" value={form.parentName} onChange={v => set({parentName: v})} />
      <HStack gap={4} wrap="wrap" vAlign="start">
        <StackItem size="fill">
          <TextInput label="Email" value={form.parentEmail} onChange={v => set({parentEmail: v})} />
        </StackItem>
        <StackItem size="fill">
          <TextInput label="Phone" value={form.parentPhone} onChange={v => set({parentPhone: v})} />
        </StackItem>
      </HStack>
      {age != null && age < 18 && (
        <Switch
          label="Parent agrees to class sharing"
          description="Lets them share passed recordings with their class (never the whole school). Without it, recordings stay between them and you."
          value={form.parentConsent}
          onChange={parentConsent => set({parentConsent})}
        />
      )}
      <HStack gap={2} hAlign="end" vAlign="center">
        {isSaved && <Text type="supporting" color="secondary">Saved</Text>}
        <Button
          variant="primary"
          label="Save details"
          isDisabled={!isDirty}
          onClick={() => {
            updateStudent(student.id, s => {
              s.email = form.email.trim() || undefined;
              s.birthYear = Number(form.birthYear) || undefined;
              s.timezone = form.timezone;
              const p = {name: form.parentName.trim(), email: form.parentEmail.trim(), phone: form.parentPhone.trim()};
              s.parent = p.name || p.email || p.phone ? p : undefined;
              s.parentConsent = form.parentConsent || undefined;
            });
            setIsSaved(true);
          }}
        />
      </HStack>
    </VStack>
  );
}
