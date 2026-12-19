import {useEffect, useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {guide} from '../content/welcome';
import {Nova, type Mood} from './Nova';
import './motion.css';

/** Types a line out a few letters at a time, the way Nova "speaks". */
function useTyped(text: string): string {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [count, setCount] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (reduce) return setCount(text.length);
    setCount(0);
    const timer = window.setInterval(() => {
      setCount(n => {
        if (n >= text.length) {
          window.clearInterval(timer);
          return n;
        }
        return n + 2;
      });
    }, 28);
    return () => window.clearInterval(timer);
  }, [text, reduce]);
  return text.slice(0, count);
}

type Props = {
  line: string;
  mood?: Mood;
  /** side: small Nova beside the bubble. stage: big Nova above it, for big moments. */
  layout?: 'side' | 'stage';
  size?: number;
};

/** Nova and what Nova is saying right now. One line at a time. */
export function Guide({line, mood = 'happy', layout = 'side', size}: Props) {
  const typed = useTyped(line);
  const bubble = (
    <Card elevation="low" padding={4} className={layout === 'stage' ? 'nova-bubble nova-bubble-below' : 'nova-bubble'}>
      <VStack gap={1}>
        <Text type="supporting" weight="semibold" color="accent">{guide.name}</Text>
        <Text type="large" aria-hidden>
          {typed || '\u00a0'}
        </Text>
        <VisuallyHidden>{line}</VisuallyHidden>
      </VStack>
    </Card>
  );
  if (layout === 'stage') {
    return (
      <VStack gap={4} hAlign="center" className="wydo-pop">
        <Nova mood={mood} size={size ?? 168} />
        {bubble}
      </VStack>
    );
  }
  return (
    <HStack gap={3} vAlign="start" className="wydo-in-up">
      <Nova mood={mood} size={size ?? 72} />
      <StackItem size="fill">{bubble}</StackItem>
    </HStack>
  );
}
