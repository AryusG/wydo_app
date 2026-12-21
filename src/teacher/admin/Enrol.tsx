import {useMemo, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {DottedCircleIcon} from '../../shared/icons';
import {Step, Stepper} from '@astryxdesign/core/Stepper';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {newId, useStore} from '../../data/store';
import {
  ageFrom, CHECKOUT_URL, COHORT_SIZE, draftSales, dueToday, localTimeIn, planPriceText, pounds, salesOf, timeZones,
  type Enrolment,
} from '../../data/sales';
import {timeAgo} from '../../shared/format';
import {CopyButton} from './Invite';
import {StudentProfile} from '../StudentProfile';

type Form = {
  name: string;
  email: string;
  birthYear: string;
  timezone: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  parentConsent: boolean;
  cohortId: string | null;
  planId: string | null;
  method: Enrolment['method'] | null;
};

const steps = ['Student', 'Parent', 'Plan', 'Payment'];
const thisYear = new Date().getFullYear();
const here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/London';
const blank = (cohortId: string | null): Form => ({
  name: '', email: '', birthYear: '', timezone: here, parentName: '', parentEmail: '', parentPhone: '', parentConsent: false,
  cohortId, planId: null, method: null,
});
const isEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s.trim());

/**
 * Add a student while on a sales call. One short step at a time, in the order
 * the conversation goes: who they are, who pays, which plan, how to pay.
 * Prototype: no email is sent and no card is charged.
 */
export function Enrol() {
  const {data, update} = useStore();
  const sales = salesOf(data);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(() => blank(data.cohorts[0]?.id ?? null));
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [done, setDone] = useState<{name: string; method: Enrolment['method']; sentTo: string} | null>(null);
  const set = (patch: Partial<Form>) => setForm(f => ({...f, ...patch}));
  const zones = useMemo(() => [...new Set([here, ...timeZones()])].map(z => ({value: z, label: z.replace(/_/g, ' ')})), []);

  const year = Number(form.birthYear);
  const isYearOk = form.birthYear === '' || (Number.isInteger(year) && year > 1900 && year <= thisYear);
  const age = isYearOk ? ageFrom(year || undefined) : null;
  const isMinor = age != null && age < 18;
  const plan = sales.plans.find(p => p.id === form.planId);
  /** Under 18s: the invite and receipts go to the parent. */
  const payerEmail = isMinor || !form.email ? form.parentEmail : form.email;

  const stepOk = [
    form.name.trim() !== '' && isYearOk && (form.email === '' || isEmail(form.email)),
    isMinor ? form.parentName.trim() !== '' && isEmail(form.parentEmail) : form.parentEmail === '' || isEmail(form.parentEmail),
    plan != null,
    form.method != null && (form.method === 'phone' || isEmail(payerEmail)),
  ];

  const finish = (isPaid: boolean) => {
    if (!plan || !form.method) return;
    const studentId = newId('u');
    update(draft => {
      draft.students.push({
        id: studentId, name: form.name.trim(), cohortId: form.cohortId, courseAccess: 'all', hasCommunity: true,
        stageIndex: 0, isOnboarded: false, completedLessonIds: [], justUnlockedStageIndex: null, joinedAt: Date.now(),
        email: form.email.trim() || undefined, birthYear: year || undefined, timezone: form.timezone,
        parent: form.parentName || form.parentEmail || form.parentPhone
          ? {name: form.parentName.trim(), email: form.parentEmail.trim(), phone: form.parentPhone.trim()}
          : undefined,
        parentConsent: isMinor && form.parentConsent ? true : undefined,
      });
      draftSales(draft).enrolments.push({
        id: newId('en'), studentId, planId: plan.id, method: form.method!, status: isPaid ? 'paid' : 'waiting',
        sentTo: form.method === 'phone' ? 'Paid on the call' : payerEmail.trim(), createdAt: Date.now(), paidAt: isPaid ? Date.now() : undefined,
      });
    });
    setDone({name: form.name.trim(), method: form.method, sentTo: payerEmail.trim()});
    setForm(blank(form.cohortId));
    setStep(0);
  };

  /** A step counts as done only when it has something in it (an empty optional step is not done). */
  const isFilled = [
    stepOk[0] && form.name.trim() !== '',
    stepOk[1] && (form.parentName.trim() !== '' || form.parentEmail.trim() !== '' || form.parentPhone.trim() !== ''),
    stepOk[2],
    false,
  ];
  /** Earlier steps still missing something. Any tab can be opened, but these block payment. */
  const missing = steps.filter((_, i) => i < 3 && !stepOk[i]);
  const isReady = missing.length === 0 && stepOk[3];

  const next = () => {
    if (!stepOk[step]) return;
    if (step === 3 && !isReady) return;
    if (step < 3) setStep(step + 1);
    else if (form.method === 'phone') setIsPayOpen(true);
    else finish(false);
  };

  return (
    <VStack gap={8}>
      <VStack gap={1}>
        <Heading level={1}>Add a student</Heading>
        <Text color="secondary">For sales calls. Fill it in as you talk, then send the invite or take payment.</Text>
      </VStack>

      {done && (
        <Banner
          status="success"
          title={done.method === 'phone' ? `${done.name} is in. Paid on the call.` : `${done.name} is added. ${done.method === 'invite' ? 'Invite' : 'Checkout link'} ready for ${done.sentTo}.`}
          description="Prototype: no email was sent and no card was charged."
          isDismissable
          collapsible={false}
          onDismiss={() => setDone(null)}
        />
      )}

      <Stepper activeStep={step} label="Add a student" onStepClick={setStep} density="compact" horizontalOptions={{minimumStepWidth: 96, collapsedVariant: 'withLabel'}}>
        {steps.map((s, i) => (
          <Step
            key={s}
            step={i}
            label={s}
            isOptional={i === 1 && !isMinor}
            // Green only when the step is really filled in; anything else shows a dotted circle.
            status={i !== step && isFilled[i] ? 'success' : undefined}
            indicator={i === step ? 'auto' : isFilled[i] ? 'auto' : <DottedCircleIcon width={20} height={20} className="step-todo" />}
          />
        ))}
      </Stepper>

      <Card variant="muted" padding={5}>
        <VStack gap={5}>
          {step === 0 && (
            <>
              <TextInput label="Student's name" value={form.name} onChange={v => set({name: v})} hasAutoFocus autoComplete="off" onEnter={next} />
              <HStack gap={4} wrap="wrap" vAlign="start">
                <StackItem size="fill">
                  <TextInput
                    label="Birth year"
                    inputMode="numeric"
                    placeholder="e.g. 2012"
                    value={form.birthYear}
                    onChange={v => set({birthYear: v.replace(/\D/g, '').slice(0, 4)})}
                    description={age != null ? `${age} this year${isMinor ? ', so a parent pays' : ''}` : undefined}
                    status={isYearOk ? undefined : {type: 'error', message: 'Four digits, like 2012'}}
                    onEnter={next}
                  />
                </StackItem>
                <StackItem size="fill">
                  <Selector
                    label="Time zone"
                    hasSearch
                    value={form.timezone}
                    onChange={v => v && set({timezone: v})}
                    options={zones}
                    description={`It's ${localTimeIn(form.timezone)} there now`}
                  />
                </StackItem>
              </HStack>
              <TextInput
                label="Student's email"
                type="email"
                isOptional
                value={form.email}
                onChange={v => set({email: v})}
                description="For signing in. Younger students can use a parent's."
                status={form.email && !isEmail(form.email) ? {type: 'error', message: 'Check the email'} : undefined}
                onEnter={next}
              />
            </>
          )}

          {step === 1 && (
            <>
              <Text color="secondary">{isMinor ? `${form.name || 'They'} is under 18, so we'll send the invite and receipts to a parent.` : 'Optional for adults. Add one if someone else pays.'}</Text>
              <TextInput label="Parent's name" value={form.parentName} onChange={v => set({parentName: v})} hasAutoFocus isOptional={!isMinor} onEnter={next} />
              <HStack gap={4} wrap="wrap" vAlign="start">
                <StackItem size="fill">
                  <TextInput
                    label="Parent's email"
                    type="email"
                    value={form.parentEmail}
                    onChange={v => set({parentEmail: v})}
                    isOptional={!isMinor}
                    status={form.parentEmail && !isEmail(form.parentEmail) ? {type: 'error', message: 'Check the email'} : undefined}
                    onEnter={next}
                  />
                </StackItem>
                <StackItem size="fill">
                  <TextInput label="Parent's phone" type="tel" inputMode="tel" isOptional value={form.parentPhone} onChange={v => set({parentPhone: v})} onEnter={next} />
                </StackItem>
              </HStack>
              {isMinor && (
                <Switch
                  label="Parent agrees to class sharing"
                  description="Ask the parent. Yes lets the student share passed recordings with their class only, never the whole school. You can change it later."
                  value={form.parentConsent}
                  onChange={parentConsent => set({parentConsent})}
                />
              )}
            </>
          )}

          {step === 2 && (
            <>
              <SelectableCardGroup label="Plan" isLabelHidden value={form.planId ?? ''} onChange={v => set({planId: v})}>
                {sales.plans.filter(p => p.isOn).map(p => (
                  <SelectableCard key={p.id} value={p.id} label={p.name} padding={4}>
                    <VStack gap={1}>
                      <Text weight="semibold">{p.name}</Text>
                      <Text weight="semibold" color="accent">{planPriceText(p)}</Text>
                      <Text type="supporting" color="secondary">
                        {p.summary}
                        {p.freeSessions > 0 ? ` Includes ${p.freeSessions === 1 ? 'a free 1:1 starter session' : `${p.freeSessions} free 1:1 sessions`}.` : ''}
                      </Text>
                    </VStack>
                  </SelectableCard>
                ))}
              </SelectableCardGroup>
              {data.cohorts.length > 0 && (
                <Selector
                  label="Cohort"
                  value={form.cohortId ?? 'none'}
                  onChange={v => set({cohortId: v === 'none' ? null : v})}
                  options={[
                    ...data.cohorts.map(c => {
                      const taken = data.students.filter(s => s.cohortId === c.id).length;
                      return {value: c.id, label: c.name, description: taken >= COHORT_SIZE ? 'Full' : `${COHORT_SIZE - taken} of ${COHORT_SIZE} seats left`, disabled: taken >= COHORT_SIZE};
                    }),
                    {value: 'none', label: 'No cohort yet'},
                  ]}
                />
              )}
            </>
          )}

          {step === 3 && missing.length > 0 && (
            <Banner
              status="warning"
              title={`Finish ${missing.join(' and ')} first`}
              description="You can look around any step, but payment can't go through until the earlier steps are filled in."
              collapsible={false}
              endContent={
                <Button size="sm" label={`Go to ${missing[0]}`} onClick={() => setStep(steps.indexOf(missing[0]))} />
              }
            />
          )}
          {step === 3 && plan && (
            <>
              <MetadataList>
                <MetadataListItem label="Student">{form.name}{age != null ? `, ${age}` : ''}</MetadataListItem>
                <MetadataListItem label="Plan">{plan.name}</MetadataListItem>
                <MetadataListItem label="Due today">{pounds(dueToday(plan))}</MetadataListItem>
                {plan.upfront > 0 && plan.monthly != null && (
                  <MetadataListItem label="Then">{`${pounds(plan.monthly)}/month from month ${plan.upfrontMonths + 1}, cancel any time`}</MetadataListItem>
                )}
              </MetadataList>
              <SelectableCardGroup label="How they'll pay" value={form.method ?? ''} onChange={v => set({method: v as Enrolment['method']})}>
                <SelectableCard value="invite" label="Email an invite" padding={4}>
                  <VStack gap={1}>
                    <Text weight="semibold">Email an invite</Text>
                    <Text type="supporting" color="secondary">They sign up and pay on the checkout page later.</Text>
                  </VStack>
                </SelectableCard>
                <SelectableCard value="checkout" label="Send the checkout link now" padding={4}>
                  <VStack gap={1}>
                    <Text weight="semibold">Send the checkout link now</Text>
                    <Text type="supporting" color="secondary">They pay while you're still on the call. You'll see it go through.</Text>
                  </VStack>
                </SelectableCard>
                <SelectableCard value="phone" label="Take payment on the call" padding={4}>
                  <VStack gap={1}>
                    <Text weight="semibold">Take payment on the call</Text>
                    <Text type="supporting" color="secondary">Type their card in yourself. The subscription starts on its own later.</Text>
                  </VStack>
                </SelectableCard>
              </SelectableCardGroup>
              {form.method && form.method !== 'phone' && (
                isEmail(payerEmail) ? (
                  <VStack gap={2}>
                    <Text type="supporting" color="secondary">Goes to {payerEmail}{isMinor ? ' (parent)' : ''}</Text>
                    {form.method === 'checkout' && (
                      <Card padding={3}>
                        <HStack gap={3} vAlign="center">
                          <StackItem size="fill">
                            <Text color="accent" maxLines={1}>{`${CHECKOUT_URL}?plan=${plan.id}`}</Text>
                          </StackItem>
                          <CopyButton text={`${CHECKOUT_URL}?plan=${plan.id}`} label="Copy link" />
                        </HStack>
                      </Card>
                    )}
                  </VStack>
                ) : (
                  <Text color="secondary">Add an email in step 1 or 2 to send this.</Text>
                )
              )}
            </>
          )}

          <HStack hAlign="between" gap={2}>
            <Button variant="ghost" label="Back" isDisabled={step === 0} onClick={() => setStep(step - 1)} />
            <Button
              variant="primary"
              label={step < 3 ? 'Next' : form.method === 'phone' ? 'Take payment' : form.method === 'checkout' ? 'Send link' : 'Send invite'}
              isDisabled={!stepOk[step] || (step === 3 && !isReady)}
              onClick={next}
            />
          </HStack>
        </VStack>
      </Card>

      <Enrolments />

      {plan && (
        <PayOnCall
          isOpen={isPayOpen}
          amount={dueToday(plan)}
          onClose={() => setIsPayOpen(false)}
          onPaid={() => {
            setIsPayOpen(false);
            finish(true);
          }}
        />
      )}
    </VStack>
  );
}

/** Recent enrolments, so the rep can see who still hasn't paid. Click one for their profile. */
function Enrolments() {
  const {data, update} = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const sales = salesOf(data);
  if (sales.enrolments.length === 0) return null;
  return (
    <VStack gap={3}>
      <Heading level={2}>Recent</Heading>
      <List edge="flush">
        {[...sales.enrolments].reverse().slice(0, 12).map(e => {
          const student = data.students.find(s => s.id === e.studentId);
          const plan = sales.plans.find(p => p.id === e.planId);
          const isPaid = e.status === 'paid';
          return (
            <Item
              key={e.id}
              label={student?.name ?? 'Removed student'}
              description={`${plan?.name ?? 'Plan'} · ${isPaid ? `paid ${timeAgo(e.paidAt ?? e.createdAt)}` : `${e.method === 'invite' ? 'invite' : 'checkout link'} sent to ${e.sentTo} ${timeAgo(e.createdAt)}`}`}
              startContent={<StatusDot variant={isPaid ? 'success' : 'warning'} label={isPaid ? 'Paid' : 'Waiting to pay'} />}
              onClick={student ? () => setOpenId(student.id) : undefined}
              endContent={
                isPaid ? undefined : (
                  <Button
                    size="sm"
                    label="Mark paid"
                    onClick={() =>
                      update(draft => {
                        const found = draftSales(draft).enrolments.find(x => x.id === e.id);
                        if (found) Object.assign(found, {status: 'paid', paidAt: Date.now()});
                      })
                    }
                  />
                )
              }
            />
          );
        })}
      </List>
      <StudentProfile key={openId ?? 'none'} studentId={openId} initialTab="billing" onClose={() => setOpenId(null)} />
    </VStack>
  );
}

/** A stand-in for Stripe's card form. Nothing is charged. */
export function PayOnCall({isOpen, amount, onClose, onPaid}: {isOpen: boolean; amount: number; onClose: () => void; onPaid: () => void}) {
  const [card, setCard] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const digits = card.replace(/\D/g, '');
  const isOk = digits.length >= 15 && /^\d{2}\s*\/\s*\d{2}$/.test(expiry) && /^\d{3,4}$/.test(cvc);
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={420} padding={6} purpose="form">
      <VStack gap={5}>
        <VStack gap={1}>
          <Heading level={2}>Take {pounds(amount)}</Heading>
          <Text type="supporting" color="secondary">Test mode. Try 4242 4242 4242 4242. Nothing is charged.</Text>
        </VStack>
        <TextInput label="Card number" inputMode="numeric" autoComplete="off" value={card} onChange={v => setCard(v.replace(/[^\d ]/g, '').slice(0, 23))} hasAutoFocus />
        <HStack gap={3}>
          <StackItem size="fill">
            <TextInput label="Expiry" placeholder="MM / YY" inputMode="numeric" value={expiry} onChange={setExpiry} />
          </StackItem>
          <StackItem size="fill">
            <TextInput label="CVC" inputMode="numeric" value={cvc} onChange={v => setCvc(v.replace(/\D/g, '').slice(0, 4))} />
          </StackItem>
        </HStack>
        <HStack hAlign="end" gap={2}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            label={`Charge ${pounds(amount)}`}
            isDisabled={!isOk}
            onClick={() => {
              setCard('');
              setExpiry('');
              setCvc('');
              onPaid();
            }}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}
