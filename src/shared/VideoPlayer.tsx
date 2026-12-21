import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Icon} from '@astryxdesign/core/Icon';
import {Stack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {PlayIcon} from './icons';

type Source = {kind: 'file'; src: string} | {kind: 'embed'; src: string} | {kind: 'none'};

/** Turns whatever link the teacher pasted into something the page can play. */
export function videoSource(url: string): Source {
  const link = url.trim();
  if (!link) return {kind: 'none'};
  if (/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(link)) return {kind: 'file', src: link};
  // A video picked on this device (an object URL). Plays straight from the file.
  if (link.startsWith('blob:')) return {kind: 'file', src: link};
  const youtube = link.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  if (youtube) return {kind: 'embed', src: `https://www.youtube.com/embed/${youtube[1]}?rel=0`};
  const vimeo = link.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return {kind: 'embed', src: `https://player.vimeo.com/video/${vimeo[1]}`};
  const gumlet = link.match(/gumlet\.(?:tv|io)\/(?:watch|embed)\/([\w-]+)/);
  if (gumlet) return {kind: 'embed', src: `https://play.gumlet.io/embed/${gumlet[1]}`};
  if (/^https:\/\//.test(link)) return {kind: 'embed', src: link};
  return {kind: 'none'};
}

const frame = {width: '100%', height: '100%', border: 0, borderRadius: 'var(--radius-container)'};

type Props = {
  url: string;
  title: string;
  /** Fires when a file video plays to the end. Embeds can't report this. */
  onEnded?: () => void;
};

export function VideoPlayer({url, title, onEnded}: Props) {
  const source = videoSource(url);
  return (
    <AspectRatio ratio={16 / 9}>
      {source.kind === 'file' ? (
        <video src={source.src} title={title} controls playsInline onEnded={onEnded} style={{...frame, backgroundColor: 'var(--color-background-muted)'}} />
      ) : source.kind === 'embed' ? (
        <iframe src={source.src} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen style={frame} />
      ) : (
        <Card variant="muted" height="100%" padding={4}>
          <Center height="100%">
            <Stack gap={2} hAlign="center">
              <Icon icon={PlayIcon} size="lg" color="accent" />
              <Text color="secondary" justify="center">Video goes here</Text>
            </Stack>
          </Center>
        </Card>
      )}
    </AspectRatio>
  );
}

export function hasPlayableEnd(url: string): boolean {
  return videoSource(url).kind === 'file';
}
