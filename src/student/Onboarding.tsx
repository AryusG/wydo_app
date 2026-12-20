import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {welcome} from '../content/welcome';
import {firstName} from '../data/access';
import {useStore} from '../data/store';
import type {Look, Student} from '../data/types';
import {Center} from '@astryxdesign/core/Center';
import {Nova} from '../guide/Nova';
import {CharacterBuilder} from './CharacterBuilder';
import {Confetti} from '../guide/Confetti';
import {Guide} from '../guide/Guide';
import {voice} from '../guide/voice';
import {hasPlayableEnd, VideoPlayer} from '../shared/VideoPlayer';
import {FocusScreen} from './FocusScreen';

/** Four steps: the guide says hello, you make your character, the welcome video, then the one first step. */
export function Onboarding({student, isPreview, onDone}: {student: Student; isPreview: boolean; onDone: (mode: 'try' | 'steps') => void}) {
  const {data, updateStudent} = useStore();
  const [look, setLook] = useState<Look>(student.look ?? {hat: 'beanie', color: 'purple', hair: 'pigtails'});
  const [step, setStep] = useState(0);
  const [lastStep, setLastStep] = useState(0);
  const [hasWatched, setHasWatched] = useState(false);
  const mustWatch = hasPlayableEnd(welcome.videoUrl) && !hasWatched;
  const go = (next: number) => {
    setLastStep(step);
    setStep(next);
  };
  const direction = step >= lastStep ? 'forward' : 'back';

  if (step === 0) {
    return (
      <FocusScreen screenKey="hello" direction={direction} progress={1 / 4} primaryLabel="Let's begin" onPrimary={() => go(1)}>
        <VStack gap={6} vAlign="center" minHeight="58dvh">
          <Guide layout="stage" mood="wave" line={voice.hello(firstName(student.name))} />
        </VStack>
      </FocusScreen>
    );
  }

  if (step === 1) {
    return (
      <FocusScreen
        screenKey="character"
        direction={direction}
        progress={2 / 4}
        onBack={() => go(0)}
        primaryLabel="That's me"
        onPrimary={() => {
          updateStudent(student.id, s => void (s.look = look));
          go(2);
        }}
      >
        <VStack gap={5} paddingBlockStart={2}>
          <Guide mood="think" line={voice.makeYou} size={56} />
          <CharacterBuilder look={look} onChange={setLook} />
        </VStack>
      </FocusScreen>
    );
  }

  if (step === 2) {
    return (
      <FocusScreen
        screenKey="video"
        direction={direction}
        progress={3 / 4}
        onBack={() => go(1)}
        primaryLabel={mustWatch ? 'Watch to continue' : 'Continue'}
        isPrimaryDisabled={mustWatch}
        onPrimary={() => go(3)}
        secondaryLabel={isPreview && mustWatch ? 'Skip video (preview only)' : undefined}
        onSecondary={() => setHasWatched(true)}
      >
        <VStack gap={5} paddingBlockStart={2}>
          <Heading level={1}>{welcome.title}</Heading>
          <VideoPlayer url={welcome.videoUrl} title={welcome.title} onEnded={() => setHasWatched(true)} />
          <Text color="secondary">{welcome.message}</Text>
          <Guide mood="think" line={voice.beforeVideo} />
        </VStack>
      </FocusScreen>
    );
  }

  return (
    <FocusScreen
      screenKey="ready"
      direction={direction}
      progress={1}
      onBack={() => go(2)}
      primaryLabel="Try the final level"
      onPrimary={() => onDone('try')}
      footerExtra={<Button variant="ghost" width="100%" label="Learn step by step" onClick={() => onDone('steps')} />}
    >
      <Confetti />
      <VStack gap={8} vAlign="center" minHeight="58dvh">
        <Heading level={1} type="display-3" justify="center">You're in</Heading>
        <Center className="wydo-pop">
          <Nova look={look} mood="cheer" size={168} />
        </Center>
        <VStack gap={2}>
          <Text type="large" weight="semibold" justify="center">Your goal: {data.outcome.title}</Text>
          <Text color="secondary" justify="center">Try the real thing first and the guide will tell you what to work on. Or go step by step. You can try the final level any time.</Text>
        </VStack>
      </VStack>
    </FocusScreen>
  );
}
