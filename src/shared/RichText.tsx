import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {TextInput} from '@astryxdesign/core/TextInput';
import {sanitizeHtml} from './richText';
import {BoldIcon, BulletsIcon, ImageIcon, ItalicIcon, LinkIcon, NumbersIcon, PlayIcon, QuoteIcon, RuleIcon, StrikeIcon} from './icons';
import './prose.css';

/** Shows lesson text with the same typography the editor uses. */
export function RichTextView({html}: {html: string}) {
  // Sanitised on the way in and out: teachers write it, students read it.
  return <div className="wydo-prose" dangerouslySetInnerHTML={{__html: sanitizeHtml(html)}} />;
}

type EditorProps = {
  html: string;
  onChange: (html: string) => void;
  placeholder?: string;
  /** The lesson's video sits above the text; the toolbar's video button sets it. */
  videoUrl: string;
  onVideoUrlChange: (url: string) => void;
};

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * A small writing surface: you type straight into the lesson. The toolbar
 * covers what a lesson needs and nothing more.
 */
export function RichTextEditor({html, onChange, placeholder = 'Start writing…', videoUrl, onVideoUrlChange}: EditorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const savedRange = useRef<Range | null>(null);
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const [link, setLink] = useState('https://');
  const [video, setVideo] = useState(videoUrl);

  // Seed the editable area once; after that the DOM owns the text while typing.
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = sanitizeHtml(html);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = () => ref.current && onChange(ref.current.innerHTML);
  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && ref.current?.contains(sel.anchorNode)) savedRange.current = sel.getRangeAt(0).cloneRange();
  };
  const restoreSelection = () => {
    ref.current?.focus();
    const sel = window.getSelection();
    if (savedRange.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
  };
  const run = (command: string, value?: string) => {
    restoreSelection();
    document.execCommand(command, false, value);
    saveSelection();
    emit();
  };
  const block = (tag: string) => run('formatBlock', tag);

  const tool = (label: string, icon: ReactNode, onClick: () => void) => (
    <IconButton variant="ghost" size="sm" label={label} tooltip={label} icon={icon} onClick={onClick} />
  );
  const textTool = (label: string, text: string, onClick: () => void) => (
    <Button variant="ghost" size="sm" label={label} tooltip={label} onClick={onClick}>{text}</Button>
  );

  return (
    <VStack gap={3}>
      <HStack gap={0.5} wrap="wrap" vAlign="center" className="wydo-toolbar">
        {textTool('Heading', 'H1', () => block('H2'))}
        {textTool('Subheading', 'H2', () => block('H3'))}
        {textTool('Normal text', 'T', () => block('P'))}
        {tool('Bold', <Icon icon={BoldIcon} />, () => run('bold'))}
        {tool('Italic', <Icon icon={ItalicIcon} />, () => run('italic'))}
        {tool('Strikethrough', <Icon icon={StrikeIcon} />, () => run('strikeThrough'))}
        {tool('Bulleted list', <Icon icon={BulletsIcon} />, () => run('insertUnorderedList'))}
        {tool('Numbered list', <Icon icon={NumbersIcon} />, () => run('insertOrderedList'))}
        {tool('Quote', <Icon icon={QuoteIcon} />, () => block('BLOCKQUOTE'))}
        {tool('Divider', <Icon icon={RuleIcon} />, () => run('insertHorizontalRule'))}
        {tool('Picture', <Icon icon={ImageIcon} />, () => fileRef.current?.click())}
        <Popover
          isOpen={isLinkOpen}
          onOpenChange={setIsLinkOpen}
          label="Add a link"
          width={300}
          content={
            <VStack gap={2}>
              <TextInput label="Link" value={link} onChange={setLink} hasAutoFocus />
              <HStack hAlign="end">
                <Button
                  size="sm"
                  variant="primary"
                  label="Add link"
                  onClick={() => {
                    setIsLinkOpen(false);
                    if (/^https?:\/\/.+/.test(link)) run('createLink', link);
                  }}
                />
              </HStack>
            </VStack>
          }
        >
          {tool('Link', <Icon icon={LinkIcon} />, () => setIsLinkOpen(true))}
        </Popover>
        <Popover
          isOpen={isVideoOpen}
          onOpenChange={setIsVideoOpen}
          label="Lesson video"
          width={320}
          content={
            <VStack gap={2}>
              <TextInput
                label="Video link"
                description="mp4, Gumlet, YouTube or Vimeo. It shows above the text."
                value={video}
                onChange={setVideo}
                hasAutoFocus
              />
              <HStack hAlign="end" gap={2}>
                {videoUrl && <Button size="sm" variant="ghost" label="Remove video" onClick={() => { onVideoUrlChange(''); setVideo(''); setIsVideoOpen(false); }} />}
                <Button size="sm" variant="primary" label="Set video" onClick={() => { onVideoUrlChange(video.trim()); setIsVideoOpen(false); }} />
              </HStack>
            </VStack>
          }
        >
          {tool('Video', <Icon icon={PlayIcon} />, () => setIsVideoOpen(true))}
        </Popover>
      </HStack>
      <div
        ref={ref}
        className="wydo-prose wydo-editable"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Lesson text"
        data-placeholder={placeholder}
        onInput={emit}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        onBlur={saveSelection}
        style={{minHeight: 160} as CSSProperties}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const url = await readAsDataUrl(file);
          run('insertHTML', `<img src="${url}" alt="">`);
        }}
      />
    </VStack>
  );
}
