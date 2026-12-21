import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Dialog} from '@astryxdesign/core/Dialog';
import {FileInput} from '@astryxdesign/core/FileInput';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useStore} from '../data/store';
import {
  currentWeek, draftMission, missionStart, WEEK, guaranteeOf, hasEarnedReward, isMissionDone, isOnMissions, missionFor, missionSettingsOf, tallyOf,
  type MissionSettings,
} from '../data/missions';
import {pounds} from '../data/sales';
import type {Student} from '../data/types';
import {VideoPlayer} from '../shared/VideoPlayer';

/** Videos picked in this visit. Older object URLs died with the page, so they aren't played. */
const liveUrls = new Set<string>();

const day = (ms: number) => new Date(ms).toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'short'});

/** One dot per week: filled when that week's video is in, ringed for this week. */
export function MissionDots({settings, student}: {settings: MissionSettings; student: Student}) {
  const week = currentWeek(settings, student);
  return (
    <HStack gap={1.5} wrap="wrap" aria-label={`${tallyOf(settings, student).done} of ${settings.weeks} missions done`}>
      {Array.from({length: settings.weeks}, (_, i) => {
        const w = i + 1;
        const done = isMissionDone(missionFor(student, w));
        const cls = done ? 'journey-node journey-node-done' : w === week ? 'journey-node journey-node-current' : 'journey-node';
        return (
          <Center key={w} width={26} height={26} className={cls}>
            {done ? <Icon icon="check" size="sm" color="inherit" /> : <Text type="supporting" color="inherit">{w}</Text>}
          </Center>
        );
      })}
    </HStack>
  );
}

/**
 * This week's mission on the Today tab: set a goal, then upload one video of
 * what you're working on. Reaching the goal isn't required; the video is.
 * After the trial it shows the guarantee choice, and at the end the reward call.
 */
export function MissionCard({student}: {student: Student}) {
  const {data, updateStudent} = useStore();
  const settings = missionSettingsOf(data);
  const [goal, setGoal] = useState('');
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [isRefundOpen, setIsRefundOpen] = useState(false);
  if (!settings.isOn || !isOnMissions(student)) return null;

  const week = currentWeek(settings, student);
  const isFinished = week > settings.weeks;
  const mission = missionFor(student, week);
  const tally = tallyOf(settings, student);
  const state = guaranteeOf(settings, student);
  const rest = settings.weeks - settings.trialWeeks;

  const saveGoal = () => {
    const text = goal.trim();
    if (!text) return;
    updateStudent(student.id, s => void (draftMission(s, week).goal = text));
    setGoal('');
    setIsEditingGoal(false);
  };
  const upload = (file: File | File[] | null) => {
    const f = Array.isArray(file) ? file[0] : file;
    if (!f) return;
    const url = URL.createObjectURL(f);
    liveUrls.add(url);
    updateStudent(student.id, s => void (draftMission(s, week).video = {name: f.name, size: f.size, uploadedAt: Date.now(), url}));
  };

  const guaranteeLine =
    state.kind === 'trial'
      ? state.isOnTrack
        ? `Money-back guarantee: upload a video in each of your first ${settings.trialWeeks} weeks and you can get your ${pounds(settings.trialPrice)} back.`
        : 'You missed a mission in your trial, so the money-back guarantee is off. Keep going: every video still counts.'
      : null;

  return (
    <VStack gap={4}>
      <Card elevation="low" padding={5}>
        <VStack gap={4}>
          <HStack hAlign="between" vAlign="center">
            <VStack gap={0.5}>
              <Text type="supporting" weight="semibold" color="accent">{isFinished ? 'Missions' : `Week ${week} of ${settings.weeks}`}</Text>
              <Heading level={3}>{isFinished ? 'Challenge finished' : "This week's mission"}</Heading>
            </VStack>
            <Text type="supporting" color="secondary">{tally.done} of {tally.due} done</Text>
          </HStack>
          <MissionDots settings={settings} student={student} />

          {!isFinished && (!mission?.goal || isEditingGoal) && (
            <VStack gap={2}>
              <Text color="secondary">What do you want to get to this week? Pick your own goal.</Text>
              <HStack gap={2} vAlign="end">
                <StackItem size="fill">
                  <TextInput label="Your goal this week" isLabelHidden placeholder="Such as: bars 1 to 8 at full speed" value={goal} onChange={setGoal} onKeyDown={e => e.key === 'Enter' && saveGoal()} />
                </StackItem>
                <Button variant="primary" label="Set goal" isDisabled={!goal.trim()} onClick={saveGoal} />
              </HStack>
            </VStack>
          )}

          {!isFinished && mission?.goal && !isEditingGoal && (
            <VStack gap={3}>
              <HStack gap={2} vAlign="center">
                <StackItem size="fill">
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">Your goal</Text>
                    <Text weight="semibold">{mission.goal}</Text>
                  </VStack>
                </StackItem>
                <Button
                  variant="ghost"
                  size="sm"
                  label="Change"
                  onClick={() => {
                    setGoal(mission.goal);
                    setIsEditingGoal(true);
                  }}
                />
              </HStack>
              {isMissionDone(mission) ? (
                <VStack gap={2}>
                  <HStack gap={2} vAlign="center">
                    <Icon icon="check" color="accent" />
                    <Text weight="semibold">Mission done. {mission.video?.name} is in.</Text>
                  </HStack>
                  {mission.video?.url && liveUrls.has(mission.video.url) && <VideoPlayer url={mission.video.url} title={`Week ${week} video`} />}
                  <FileInput label="Replace your video" accept="video/*" placeholder="Choose another video" value={null} onChange={upload} />
                </VStack>
              ) : (
                <VStack gap={2}>
                  <FileInput
                    label="Upload this week's video"
                    description="Film what you're working on. You don't have to reach your goal: the video is the mission."
                    accept="video/*"
                    mode="dropzone"
                    placeholder="Choose a video"
                    value={null}
                    onChange={upload}
                  />
                  <Text type="supporting" color="secondary">Week {week} ends {day(missionStart(student) + week * WEEK)}.</Text>
                </VStack>
              )}
            </VStack>
          )}

          {guaranteeLine && <Text type="supporting" color="secondary">{guaranteeLine}</Text>}
        </VStack>
      </Card>

      {state.kind === 'earned' && (
        <Card variant="muted" padding={5}>
          <VStack gap={3}>
            <Heading level={3}>Trial missions done</Heading>
            <Text color="secondary">
              That's your guarantee kept. You can carry on with the other {rest} weeks of the challenge, or get your {pounds(settings.trialPrice)} back.
              Decide by {day(state.until)}.
            </Text>
            <HStack gap={2} wrap="wrap">
              <Button variant="primary" label={`Continue the next ${rest} weeks`} onClick={() => updateStudent(student.id, s => void (s.guarantee = {...s.guarantee, continuedAt: Date.now()}))} />
              <Button variant="ghost" label="Get my money back" onClick={() => setIsRefundOpen(true)} />
            </HStack>
          </VStack>
        </Card>
      )}
      {(state.kind === 'missed' || state.kind === 'expired') && !isFinished && (
        <Card variant="muted" padding={5}>
          <VStack gap={3}>
            <Heading level={3}>Keep going</Heading>
            <Text color="secondary">Your trial is over. Carry on with the other {rest} weeks and keep your missions going.</Text>
            <HStack>
              <Button variant="primary" label={`Continue the next ${rest} weeks`} onClick={() => updateStudent(student.id, s => void (s.guarantee = {...s.guarantee, continuedAt: Date.now()}))} />
            </HStack>
          </VStack>
        </Card>
      )}
      {state.kind === 'requested' && (
        <Card variant="muted" padding={5}>
          <Text color="secondary">Your refund of {pounds(settings.trialPrice)} is on its way. Your teacher will confirm when it's sent.</Text>
        </Card>
      )}

      {hasEarnedReward(settings, student) && <RewardCard settings={settings} student={student} />}

      <Dialog isOpen={isRefundOpen} onOpenChange={setIsRefundOpen} width={420} padding={5}>
        <VStack gap={4}>
          <Heading level={2}>Get your money back?</Heading>
          <Text color="secondary">
            We'll refund your {pounds(settings.trialPrice)} trial payment in full. Your access ends when the refund is sent.
          </Text>
          <HStack gap={2} hAlign="end">
            <Button variant="ghost" label="Keep going instead" onClick={() => setIsRefundOpen(false)} />
            <Button
              variant="primary"
              label="Yes, refund me"
              onClick={() => {
                updateStudent(student.id, s => void (s.guarantee = {...s.guarantee, refundRequestedAt: Date.now()}));
                setIsRefundOpen(false);
              }}
            />
          </HStack>
        </VStack>
      </Dialog>
    </VStack>
  );
}

/** Every mission done: a short call with the teacher, booked through their link. */
function RewardCard({settings, student}: {settings: MissionSettings; student: Student}) {
  const {updateStudent} = useStore();
  const booked = student.guarantee?.callBookedAt;
  return (
    <Card elevation="med" padding={5} className="outcome-card">
      <VStack gap={3}>
        <Text type="supporting" weight="semibold" color="accent">Reward unlocked</Text>
        <Heading level={3}>Your {settings.rewardMinutes}-minute call</Heading>
        <Text color="secondary">
          You did all {settings.weeks} missions. Book a {settings.rewardMinutes}-minute call with your teacher: plan what's next, or ask anything you like.
        </Text>
        {booked ? (
          <Text weight="semibold">{settings.rewardLink ? 'Booked. See you on the call.' : 'Asked for. Your teacher will send you a time and a Google Meet link.'}</Text>
        ) : (
          <HStack>
            <Button
              variant="primary"
              label="Book my call"
              onClick={() => {
                if (settings.rewardLink) window.open(settings.rewardLink, '_blank', 'noopener');
                updateStudent(student.id, s => void (s.guarantee = {...s.guarantee, callBookedAt: Date.now()}));
              }}
            />
          </HStack>
        )}
      </VStack>
    </Card>
  );
}
