import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Table} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Token} from '@astryxdesign/core/Token';
import {findStudent} from '../../data/access';
import {useStore} from '../../data/store';
import {
  currentWeek, defaultMissionSettings, guaranteeOf, guaranteeText, hasEarnedReward, isMissionDone, isOnMissions, missionFor, missionSettingsOf,
  tallyOf, WEEK, type GuaranteeState, type MissionSettings,
} from '../../data/missions';
import {pounds} from '../../data/sales';
import type {Student} from '../../data/types';
import {MissionDots} from '../../student/Missions';

const toNum = (v: string) => Math.max(0, Math.floor(Number(v.replace(/[^\d]/g, '')) || 0));
const day = (ms: number) => new Date(ms).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'});

const tokenColor = (s: GuaranteeState): 'green' | 'yellow' | 'red' | 'gray' | 'purple' | 'blue' => {
  switch (s.kind) {
    case 'earned':
      return 'green';
    case 'requested':
      return 'yellow';
    case 'refunded':
      return 'gray';
    case 'continued':
      return 'purple';
    case 'missed':
      return 'red';
    case 'trial':
      return s.isOnTrack ? 'blue' : 'red';
    default:
      return 'gray';
  }
};

export function GuaranteeToken({state}: {state: GuaranteeState}) {
  return <Token size="sm" color={tokenColor(state)} label={guaranteeText(state)} />;
}

/**
 * Admin › Missions: the rules (weeks, trial, refund, reward call) and a tally
 * of every student on missions, with refunds to send.
 */
export function Missions({onOpenStudent}: {onOpenStudent?: (studentId: string) => void}) {
  const {data, update} = useStore();
  const settings = missionSettingsOf(data);
  const change = (patch: Partial<MissionSettings>) => update(d => void (d.missionSettings = {...defaultMissionSettings, ...d.missionSettings, ...patch}));
  const students = data.students.filter(isOnMissions);
  const toRefund = students.filter(s => guaranteeOf(settings, s).kind === 'requested');
  const rest = settings.weeks - settings.trialWeeks;

  return (
    <VStack gap={8}>
      <VStack gap={1}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={1}>Weekly missions</Heading>
          <Switch label="Missions on" value={settings.isOn} onChange={on => change({isOn: on})} />
        </HStack>
        <Text color="secondary">
          Each week a student sets their own goal and uploads one video of what they're working on. The video is the mission: they don't have to reach the goal.
          Do every mission in the first {settings.trialWeeks} weeks and they can get their {pounds(settings.trialPrice)} trial back, or carry on with the other {rest} weeks.
          Do all {settings.weeks} and they get a {settings.rewardMinutes}-minute call with you.
        </Text>
      </VStack>

      {toRefund.length > 0 && (
        <VStack gap={2}>
          <Heading level={2}>Refunds to send</Heading>
          <List edge="flush">
            {toRefund.map(s => (
              <Item
                key={s.id}
                label={s.name}
                description={`Asked ${day(s.guarantee?.refundRequestedAt ?? 0)} · ${pounds(settings.trialPrice)} trial payment`}
                endContent={<RefundButton student={s} />}
              />
            ))}
          </List>
          <Text type="supporting" color="secondary">Demo: marking it refunded doesn't move money. Send the refund in Stripe for now.</Text>
        </VStack>
      )}

      <VStack gap={3}>
        <Heading level={2}>Tally</Heading>
        {students.length === 0 ? (
          <Text color="secondary">No one is on missions yet. Start them from a student's profile, under Missions.</Text>
        ) : (
          <Table
            data={students}
            idKey="id"
            hasHover
            columns={[
              {
                key: 'name',
                header: 'Student',
                renderCell: (s: Student) => (onOpenStudent ? <Button variant="ghost" size="sm" label={s.name} onClick={() => onOpenStudent(s.id)} /> : s.name),
              },
              {key: 'week', header: 'Week', renderCell: (s: Student) => (currentWeek(settings, s) > settings.weeks ? 'Finished' : `${currentWeek(settings, s)} of ${settings.weeks}`)},
              {key: 'done', header: 'Missions', align: 'end', renderCell: (s: Student) => `${tallyOf(settings, s).done} of ${tallyOf(settings, s).due}`},
              {key: 'guarantee', header: 'Guarantee', renderCell: (s: Student) => <GuaranteeToken state={guaranteeOf(settings, s)} />},
              {key: 'reward', header: 'Reward call', renderCell: (s: Student) => (hasEarnedReward(settings, s) ? (s.guarantee?.callBookedAt ? 'Booked' : 'Earned') : '')},
            ]}
          />
        )}
      </VStack>

      <VStack gap={4}>
        <Heading level={2}>Rules</Heading>
        <Grid columns={{minWidth: 160, max: 3}} gap={4}>
          <TextInput label="Weeks in the challenge" inputMode="numeric" value={String(settings.weeks)} onChange={v => change({weeks: Math.max(1, toNum(v))})} />
          <TextInput label="Trial weeks" inputMode="numeric" value={String(settings.trialWeeks)} onChange={v => change({trialWeeks: Math.min(settings.weeks, Math.max(1, toNum(v)))})} />
          <TextInput label="Trial payment (£)" description="What a refund pays back" inputMode="numeric" value={String(settings.trialPrice)} onChange={v => change({trialPrice: toNum(v)})} />
          <TextInput label="Days to claim a refund" description="After the trial ends" inputMode="numeric" value={String(settings.claimDays)} onChange={v => change({claimDays: toNum(v)})} />
          <TextInput label="Reward call (minutes)" inputMode="numeric" value={String(settings.rewardMinutes)} onChange={v => change({rewardMinutes: toNum(v)})} />
        </Grid>
        <TextInput
          label="Booking link for the reward call"
          description="A booking page or a Google Meet link. Empty: students ask, and you send them a time."
          placeholder="https://"
          value={settings.rewardLink}
          onChange={v => change({rewardLink: v.trim()})}
        />
      </VStack>
    </VStack>
  );
}

function RefundButton({student}: {student: Student}) {
  const {updateStudent} = useStore();
  return <Button size="sm" label="Mark refunded" onClick={() => updateStudent(student.id, s => void (s.guarantee = {...s.guarantee, refundedAt: Date.now()}))} />;
}

/** Profile › Missions: one student's weeks, goals and videos, and where they stand with the guarantee. */
export function StudentMissions({studentId}: {studentId: string}) {
  const {data, updateStudent} = useStore();
  const settings = missionSettingsOf(data);
  const student = findStudent(data, studentId);
  if (!student) return null;

  if (!isOnMissions(student)) {
    return (
      <VStack gap={3}>
        <Text color="secondary">{student.name} isn't on weekly missions. Start them and week 1 begins today.</Text>
        <HStack>
          <Button variant="primary" label="Start missions" onClick={() => updateStudent(student.id, s => void (s.missionsStartAt = Date.now()))} />
        </HStack>
      </VStack>
    );
  }

  const week = currentWeek(settings, student);
  const tally = tallyOf(settings, student);
  const state = guaranteeOf(settings, student);
  const weeks = Array.from({length: Math.min(week, settings.weeks)}, (_, i) => Math.min(week, settings.weeks) - i);

  return (
    <VStack gap={5}>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center">
          <Text weight="semibold">{week > settings.weeks ? 'Finished' : `Week ${week} of ${settings.weeks}`} · {tally.done} of {tally.due} done</Text>
          <GuaranteeToken state={state} />
        </HStack>
        <MissionDots settings={settings} student={student} />
        {state.kind === 'requested' && (
          <Card variant="muted" padding={3}>
            <HStack gap={3} vAlign="center">
              <StackItem size="fill">
                <Text>Asked for a {pounds(settings.trialPrice)} refund on {day(state.at)}.</Text>
              </StackItem>
              <RefundButton student={student} />
            </HStack>
          </Card>
        )}
        {hasEarnedReward(settings, student) && (
          <Text color="secondary">
            Earned the {settings.rewardMinutes}-minute call{student.guarantee?.callBookedAt ? `, booked ${day(student.guarantee.callBookedAt)}` : ', not booked yet'}.
          </Text>
        )}
      </VStack>

      <List edge="flush">
        {weeks.map(w => {
          const m = missionFor(student, w);
          const done = isMissionDone(m);
          return (
            <Item
              key={w}
              label={`Week ${w}${m?.goal ? `: ${m.goal}` : ''}`}
              description={done ? `Video in: ${m?.video?.name}, ${day(m?.video?.uploadedAt ?? 0)}` : w === week ? 'No video yet this week' : m?.goal ? 'Goal set, no video' : 'Missed'}
              endContent={<Token size="sm" color={done ? 'green' : w === week ? 'gray' : 'red'} label={done ? 'Done' : w === week ? 'Open' : 'Missed'} />}
            />
          );
        })}
      </List>

      <HStack gap={2} wrap="wrap">
        <Button
          size="sm"
          variant="ghost"
          label="Demo: skip a week ahead"
          onClick={() => updateStudent(student.id, s => void (s.missionsStartAt = (s.missionsStartAt ?? Date.now()) - WEEK))}
        />
        <Button
          size="sm"
          variant="ghost"
          label="Restart missions"
          onClick={() =>
            updateStudent(student.id, s => {
              s.missionsStartAt = Date.now();
              s.missions = [];
              s.guarantee = undefined;
            })
          }
        />
      </HStack>
    </VStack>
  );
}
