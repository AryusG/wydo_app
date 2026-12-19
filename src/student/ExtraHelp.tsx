import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {newId, useStore} from '../data/store';
import {SparkIcon} from '../shared/icons';
import {ageFrom, draftSales, extraText, freebies, pounds, salesOf, type Extra} from '../data/sales';
import type {Student} from '../data/types';

/**
 * Extra help, priced plainly: a 1:1 lesson or a video review. Free ones from
 * the plan, or earned by passing a stage, are offered first.
 * Prototype: nothing is charged.
 */
export function ExtraHelp({student}: {student: Student}) {
  const {data, update} = useStore();
  const sales = salesOf(data);
  const [isOpen, setIsOpen] = useState(false);
  const [picked, setPicked] = useState<Extra | null>(null);
  const [booked, setBooked] = useState<string | null>(null);
  const free = freebies(data, student);
  const freeFor = (e: Extra) => (e.kind === 'session' ? free.sessions : free.reviews) > 0;
  const age = ageFrom(student.birthYear);
  const isUnder18 = age != null && age < 18;
  const freeLine = [
    free.sessions > 0 ? (free.sessions === 1 ? 'a free 1:1 session' : `${free.sessions} free 1:1 sessions`) : '',
    free.reviews > 0 ? (free.reviews === 1 ? 'a free video review' : `${free.reviews} free video reviews`) : '',
  ].filter(Boolean).join(' and ');

  const close = () => {
    setIsOpen(false);
    setPicked(null);
    setBooked(null);
  };
  const confirm = (e: Extra) => {
    const isFree = freeFor(e);
    update(draft => void draftSales(draft).purchases.push({id: newId('pu'), studentId: student.id, extraId: e.id, price: isFree ? 0 : e.price, isFree, createdAt: Date.now()}));
    setBooked(e.kind === 'session' ? 'Booked. Your teacher will send you a time for your call.' : 'Done. Upload your video and your teacher will send back a review.');
    setPicked(null);
  };

  return (
    <>
      <Item
        label="Extra help"
        description={freeLine ? `You have ${freeLine}` : '1:1 lessons and video reviews'}
        startContent={<Icon icon={SparkIcon} />}
        endContent={<Icon icon="chevronRight" size="sm" color="secondary" />}
        onClick={() => setIsOpen(true)}
      />
      <Dialog isOpen={isOpen} onOpenChange={open => !open && close()} width={440} padding={5}>
        <VStack gap={5}>
          <HStack hAlign="between" vAlign="center">
            <Heading level={2}>{picked ? extraText(picked) : 'Extra help'}</Heading>
            <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={close} />
          </HStack>
          {booked ? (
            <VStack gap={4}>
              <Text>{booked}</Text>
              <Button variant="primary" label="OK" onClick={close} />
            </VStack>
          ) : picked ? (
            <VStack gap={4}>
              <Text type="large" weight="semibold">{freeFor(picked) ? 'Free' : pounds(picked.price)}</Text>
              <Text color="secondary">
                {freeFor(picked)
                  ? picked.kind === 'session' ? 'This one comes with your plan.' : 'You earned this one by passing a stage.'
                  : `Paid with the card on file${isUnder18 ? '. We email your parent the receipt' : ''}.`}
              </Text>
              <HStack gap={2} hAlign="end">
                <Button variant="ghost" label="Back" onClick={() => setPicked(null)} />
                <Button variant="primary" label={freeFor(picked) ? 'Use it' : `Pay ${pounds(picked.price)}`} onClick={() => confirm(picked)} />
              </HStack>
              <Text type="supporting" color="secondary">Prototype: nothing is charged.</Text>
            </VStack>
          ) : (
            <List edge="flush">
              {sales.extras.map(e => (
                <Item
                  key={e.id}
                  label={extraText(e)}
                  description={freeFor(e) ? `Free · usually ${pounds(e.price)}` : pounds(e.price)}
                  endContent={<Icon icon="chevronRight" size="sm" color="secondary" />}
                  onClick={() => setPicked(e)}
                />
              ))}
            </List>
          )}
        </VStack>
      </Dialog>
    </>
  );
}
