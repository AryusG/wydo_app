import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {DateTimeInput} from '@astryxdesign/core/DateTimeInput';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {newId, useStore} from '../data/store';
import type {CallEvent} from '../data/types';
import {GoogleConnect} from '../shared/GoogleConnect';
import {MonthView} from '../shared/MonthView';
import {isGoogleConnected, newMeetLink} from '../shared/meet';
import {countdown, eventsFor, isOver, kindLabel, toLocalIso, whenText} from '../shared/calendar';

/** Plan live calls. Students see the ones meant for them in their Calendar tab. */
export function CalendarPage() {
  const {data, update} = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'month'>('month');
  const all = eventsFor(data, 'all');
  const upcoming = all.filter(e => !isOver(e));
  const past = all.filter(e => isOver(e)).reverse();
  const editing = data.events.find(e => e.id === editingId);
  const audience = (e: CallEvent) => (e.cohortId ? data.cohorts.find(c => c.id === e.cohortId)?.name ?? 'A cohort' : 'Everyone');

  const addCall = (on?: Date) => {
    const start = on ? new Date(on) : new Date(Date.now() + 2 * 864e5);
    start.setHours(19, 0, 0, 0);
    const id = newId('e');
    update(d => void d.events.push({id, title: 'Q&A call', kind: 'qa', description: '', startsAt: start.getTime(), minutes: 60, link: isGoogleConnected(data) ? newMeetLink() : '', cohortId: null}));
    setEditingId(id);
  };
  const edit = (recipe: (e: CallEvent) => void) =>
    update(d => {
      const e = d.events.find(x => x.id === editingId);
      if (e) recipe(e);
    });

  return (
    <VStack gap={6}>
      <HStack hAlign="between" vAlign="center">
        <VStack gap={1}>
          <Heading level={1}>Calendar</Heading>
          <Text color="secondary">Q&A calls, masterclasses and cohort calls.</Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          <GoogleConnect isCompact />
          <Button variant="primary" label="Add call" onClick={() => addCall()} />
        </HStack>
      </HStack>
      <SegmentedControl label="View" value={view} onChange={v => setView(v as 'list' | 'month')}>
        <SegmentedControlItem value="month" label="Month" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>
      {view === 'month' ? (
        <MonthView
          events={all}
          renderDay={(date, dayEvents) => (
            <VStack gap={2}>
              <HStack hAlign="between" vAlign="center">
                <Text weight="semibold">{date.toLocaleDateString(undefined, {weekday: 'long', day: 'numeric', month: 'long'})}</Text>
                <Button size="sm" label="Add call this day" onClick={() => addCall(date)} />
              </HStack>
              {dayEvents.length === 0 ? (
                <Text color="secondary">No calls this day.</Text>
              ) : (
                <List edge="outset">
                  {dayEvents.map(e => (
                    <Item key={e.id} label={e.title} description={`${kindLabel[e.kind]} · ${whenText(e)} · ${audience(e)}`} endContent={<Text type="supporting" color="secondary">{countdown(e)}</Text>} onClick={() => setEditingId(e.id)} />
                  ))}
                </List>
              )}
            </VStack>
          )}
        />
      ) : (
        <>
        <List edge="outset">
          {upcoming.map(e => (
            <Item key={e.id} label={e.title} description={`${kindLabel[e.kind]} · ${whenText(e)} · ${audience(e)}`} endContent={<Text type="supporting" color="secondary">{countdown(e)}</Text>} onClick={() => setEditingId(e.id)} />
          ))}
        </List>
        {upcoming.length === 0 && <Text color="secondary">Nothing planned. Add your next call.</Text>}
        {past.length > 0 && (
          <VStack gap={2}>
            <Text weight="semibold" color="secondary">Past calls</Text>
            <List edge="outset" density="compact">
              {past.map(e => (
                <Item key={e.id} label={e.title} description={whenText(e)} onClick={() => setEditingId(e.id)} />
              ))}
            </List>
          </VStack>
        )}
        </>
      )}
      <Dialog isOpen={editing != null} onOpenChange={open => !open && setEditingId(null)} width={480} padding={5} purpose="form">
        {editing && (
          <VStack gap={4}>
            <Heading level={3}>Call</Heading>
            <TextInput label="Title" value={editing.title} onChange={v => edit(e => void (e.title = v))} />
            <Selector
              label="Type"
              value={editing.kind}
              onChange={v => v && edit(e => void (e.kind = v as CallEvent['kind']))}
              options={(Object.keys(kindLabel) as CallEvent['kind'][]).map(k => ({value: k, label: kindLabel[k]}))}
            />
            <DateTimeInput label="Starts" description="In your time zone. Students see it in theirs." value={toLocalIso(editing.startsAt) as never} onChange={v => v && edit(e => void (e.startsAt = new Date(v).getTime()))} />
            <Selector
              label="Length"
              value={String(editing.minutes)}
              onChange={v => v && edit(e => void (e.minutes = Number(v)))}
              options={[30, 45, 60, 90, 120].map(m => ({value: String(m), label: `${m} min`}))}
            />
            {isGoogleConnected(data) && editing.link ? (
              <VStack gap={1}>
                <Text weight="semibold">Google Meet link</Text>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Text color="secondary">{editing.link.replace('https://', '')}</Text>
                  <Button size="sm" variant="ghost" label="Copy" onClick={() => void navigator.clipboard?.writeText(editing.link)} />
                </HStack>
                <Text size="sm" color="secondary">Made automatically. Students get it on their calendar.</Text>
              </VStack>
            ) : (
              <GoogleConnect />
            )}
            <Selector
              label="Who it's for"
              value={editing.cohortId ?? 'everyone'}
              onChange={v => v && edit(e => void (e.cohortId = v === 'everyone' ? null : v))}
              options={[{value: 'everyone', label: 'Everyone'}, ...data.cohorts.map(c => ({value: c.id, label: c.name}))]}
            />
            <TextArea label="What it's about" value={editing.description} onChange={v => edit(e => void (e.description = v))} rows={2} />
            <HStack hAlign="between">
              <Button
                variant="ghost"
                label="Delete call"
                onClick={() => {
                  update(d => void (d.events = d.events.filter(x => x.id !== editing.id)));
                  setEditingId(null);
                }}
              />
              <Button variant="primary" label="Done" onClick={() => setEditingId(null)} />
            </HStack>
          </VStack>
        )}
      </Dialog>
    </VStack>
  );
}
