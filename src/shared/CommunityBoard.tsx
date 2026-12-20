import {useState, type ReactNode} from 'react';
import {Avatar} from '@astryxdesign/core/Avatar';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Link} from '@astryxdesign/core/Link';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/core/ToggleButton';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {canPostIn, findStudent, lookOf, visibleSpaces} from '../data/access';
import {Nova} from '../guide/Nova';
import {newId, useStore} from '../data/store';
import type {Post, Space} from '../data/types';
import {authorName, timeAgo} from './format';
import {ChatIcon, PlusIcon, SlidersIcon} from './icons';

type Props = {
  /** 'teacher' or the student id doing the posting. */
  viewerId: string;
  /** Which spaces to show: 'all' for the teacher, or a student's cohort. */
  cohort: string | null | 'all';
};

const ALL = 'all';

type Sort = 'default' | 'new' | 'top';
const sortLabel: Record<Sort, string> = {default: 'Default', new: 'New', top: 'Top'};
const lastActive = (p: Post) => Math.max(p.createdAt, ...p.replies.map(r => r.createdAt));
/** Default: most recently active conversation first. New: newest post. Top: most replies. */
const sorters: Record<Sort, (a: Post, b: Post) => number> = {
  default: (a, b) => lastActive(b) - lastActive(a),
  new: (a, b) => b.createdAt - a.createdAt,
  top: (a, b) => b.replies.length - a.replies.length || b.createdAt - a.createdAt,
};

/**
 * The community, like Skool: one feed, no sidebar. "Write something" sits on
 * top, and pills under it choose which space or cohort to view, All first.
 */
export function CommunityBoard({viewerId, cohort}: Props) {
  const {data} = useStore();
  const isTeacher = viewerId === 'teacher';
  const spaces = visibleSpaces(data.spaces, cohort);
  const [spaceId, setSpaceId] = useState<string>(ALL);
  const [isAdding, setIsAdding] = useState(false);
  const [sort, setSort] = useState<Sort>('default');
  const space = spaces.find(s => s.id === spaceId) ?? null;

  const pills = (
    <HStack gap={2} vAlign="center">
      <StackItem size="fill" className="chip-row">
      <HStack gap={2} vAlign="center">
      <ToggleButtonGroup label="Spaces" size="sm" value={space ? space.id : ALL} onChange={v => typeof v === 'string' && setSpaceId(v)}>
        <ToggleButton value={ALL} label="All" />
        {spaces.map(s => (
          <ToggleButton key={s.id} value={s.id} label={s.name} />
        ))}
      </ToggleButtonGroup>
      {isTeacher && <IconButton variant="ghost" size="sm" label="New space" tooltip="New space" icon={<Icon icon={PlusIcon} />} onClick={() => setIsAdding(true)} />}
      </HStack>
      </StackItem>
      {sort !== 'default' && <Text type="supporting" color="secondary">{sortLabel[sort]}</Text>}
      <MoreMenu
        label="Sort posts"
        icon={<Icon icon={SlidersIcon} />}
        items={(Object.keys(sortLabel) as Sort[]).map(k => ({label: sortLabel[k], onClick: () => setSort(k)}))}
      />
    </HStack>
  );

  return (
    <VStack gap={5}>
      <SpaceFeed key={space?.id ?? ALL} space={space} spaces={spaces} postable={spaces.filter(s => canPostIn(s, viewerId, cohort))} viewerId={viewerId} pills={pills} sort={sort} onPickSpace={setSpaceId} />
      <AddSpace isOpen={isAdding} onClose={() => setIsAdding(false)} onAdded={setSpaceId} />
    </VStack>
  );
}

function SpaceFeed({space, spaces, postable, viewerId, pills, sort, onPickSpace}: {space: Space | null; spaces: Space[]; postable: Space[]; viewerId: string; pills: ReactNode; sort: Sort; onPickSpace: (id: string) => void}) {
  const {data, update} = useStore();
  const isTeacher = viewerId === 'teacher';
  const [openPostId, setOpenPostId] = useState<string | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const ids = new Set(space ? [space.id] : spaces.map(s => s.id));
  const posts = data.posts.filter(p => ids.has(p.spaceId)).sort(sorters[sort]);
  const openPost = posts.find(p => p.id === openPostId);
  const cohortName = space?.cohortId ? data.cohorts.find(c => c.id === space.cohortId)?.name : null;
  const spaceOf = (id: string) => spaces.find(s => s.id === id);
  const writeIn = space ? postable.filter(s => s.id === space.id) : postable;
  const canWrite = writeIn.length > 0;

  if (openPost) return <PostThread post={openPost} spaceName={spaceOf(openPost.spaceId)?.name ?? ''} viewerId={viewerId} onBack={() => setOpenPostId(null)} />;

  return (
    <VStack gap={6}>
      {/* Students can start posts only in spaces open to everyone and in their own cohort. */}
      {canWrite && isComposing ? (
        <Composer
          viewerId={viewerId}
          spaces={writeIn}
          onClose={() => setIsComposing(false)}
          onPost={(body, spaceId) => writeIn.some(x => x.id === spaceId) && update(draft => void draft.posts.push({id: newId('p'), authorId: viewerId, spaceId, body, createdAt: Date.now(), replies: []}))}
        />
      ) : canWrite ? (
        <ClickableCard label="Write something" padding={4} className="post-card" onClick={() => setIsComposing(true)}>
          <HStack gap={3} vAlign="center">
            <Face authorId={viewerId} size={40} />
            <Text type="large" color="secondary">Write something</Text>
          </HStack>
        </ClickableCard>
      ) : null}
      {pills}
      {space && (
        <VStack gap={1}>
          <Heading level={2}># {space.name}</Heading>
          <Text color="secondary">
            {space.description}
            {isTeacher ? (cohortName ? ` Only ${cohortName} can see this.` : ' Everyone can see this.') : ''}
          </Text>
        </VStack>
      )}
      {posts.length === 0 ? (
        <EmptyState icon={<Icon icon={ChatIcon} size="lg" />} title="Nothing here yet" description="Start the first conversation." />
      ) : (
        <VStack gap={4}>
          {posts.map(post => (
            <PostSummary
              key={post.id}
              post={post}
              spaceName={space ? undefined : spaceOf(post.spaceId)?.name}
              onPickSpace={() => onPickSpace(post.spaceId)}
              onOpen={() => setOpenPostId(post.id)}
            />
          ))}
        </VStack>
      )}
      {isTeacher && space && (
        <HStack>
          <Button
            variant="ghost"
            size="sm"
            label="Delete space"
            onClick={() => {
              update(draft => {
                draft.spaces = draft.spaces.filter(s => s.id !== space.id);
                draft.posts = draft.posts.filter(p => p.spaceId !== space.id);
              });
              onPickSpace(ALL);
            }}
          />
        </HStack>
      )}
    </VStack>
  );
}

/** A student's own character, or the teacher's avatar. */
function Face({authorId, size}: {authorId: string; size: number}) {
  const {data} = useStore();
  const student = findStudent(data, authorId);
  if (student) return <Nova look={lookOf(student)} isHeadOnly isStill size={size} />;
  return <Avatar name={authorName(data, authorId)} size={size >= 40 ? 'md' : 'sm'} tooltip={false} />;
}

function Byline({authorId, time, spaceName, onPickSpace}: {authorId: string; time: number; spaceName?: string; onPickSpace?: () => void}) {
  const {data} = useStore();
  const name = authorName(data, authorId);
  return (
    <HStack gap={2} vAlign="center">
      <Face authorId={authorId} size={32} />
      <VStack>
        <Text weight="semibold">{name}</Text>
        <HStack gap={1} vAlign="center">
          <Text type="supporting" color="secondary">{timeAgo(time)}</Text>
          {spaceName && (
            <>
              <Text type="supporting" color="secondary">·</Text>
              <Link onClick={onPickSpace} type="supporting">{spaceName}</Link>
            </>
          )}
        </HStack>
      </VStack>
    </HStack>
  );
}

function PostSummary({post, spaceName, onPickSpace, onOpen}: {post: Post; spaceName?: string; onPickSpace: () => void; onOpen: () => void}) {
  const count = post.replies.length;
  return (
    <Card padding={5} className="post-card">
      <VStack gap={3}>
        <Byline authorId={post.authorId} time={post.createdAt} spaceName={spaceName} onPickSpace={onPickSpace} />
        <Text>{post.body}</Text>
        <HStack>
          <Button variant="ghost" size="sm" label={count === 0 ? 'Reply' : count === 1 ? '1 reply' : `${count} replies`} onClick={onOpen} />
        </HStack>
      </VStack>
    </Card>
  );
}

function PostThread({post, spaceName, viewerId, onBack}: {post: Post; spaceName: string; viewerId: string; onBack: () => void}) {
  const {update} = useStore();
  const [reply, setReply] = useState('');
  const isTeacher = viewerId === 'teacher';
  const send = () => {
    const body = reply.trim();
    if (!body) return;
    update(draft => {
      draft.posts.find(p => p.id === post.id)?.replies.push({id: newId('r'), authorId: viewerId, body, createdAt: Date.now()});
    });
    setReply('');
  };
  return (
    <VStack gap={6}>
      <HStack hAlign="between">
        <Button variant="ghost" size="sm" icon={<Icon icon="chevronLeft" />} label={`# ${spaceName}`} onClick={onBack} />
        {isTeacher && (
          <Button
            variant="ghost"
            size="sm"
            label="Delete post"
            onClick={() => {
              update(draft => void (draft.posts = draft.posts.filter(p => p.id !== post.id)));
              onBack();
            }}
          />
        )}
      </HStack>
      <Card padding={5} className="post-card">
        <VStack gap={3}>
          <Byline authorId={post.authorId} time={post.createdAt} />
          <Text type="large">{post.body}</Text>
        </VStack>
      </Card>
      <VStack gap={3} paddingInlineStart={6}>
        {post.replies.map(r => (
          <Card key={r.id} padding={4} className="post-card">
            <VStack gap={2}>
              <Byline authorId={r.authorId} time={r.createdAt} />
              <Text>{r.body}</Text>
            </VStack>
          </Card>
        ))}
      </VStack>
      <VStack gap={2}>
        <TextArea label="Your reply" isLabelHidden placeholder="Write a reply" value={reply} onChange={setReply} rows={2} />
        <HStack hAlign="end">
          <Button variant="primary" label="Reply" isDisabled={!reply.trim()} onClick={send} />
        </HStack>
      </VStack>
    </VStack>
  );
}

/**
 * Writing a post happens in place: the "Write something" card opens into the
 * post itself, with your name on top and the text where the post's text will
 * be, so what you see while writing is how it will look.
 */
function Composer({viewerId, spaces, onClose, onPost}: {viewerId: string; spaces: Space[]; onClose: () => void; onPost: (body: string, spaceId: string) => void}) {
  const {data} = useStore();
  const [body, setBody] = useState('');
  const [spaceId, setSpaceId] = useState(spaces.find(s => s.name === 'General')?.id ?? spaces[0]?.id ?? '');
  const target = spaces.find(s => s.id === spaceId) ?? spaces[0];
  return (
    <Card padding={5} className="post-card post-card-writing">
      <VStack gap={3}>
        <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap">
          <HStack gap={2} vAlign="center">
            <Face authorId={viewerId} size={32} />
            <VStack>
              <Text weight="semibold">{authorName(data, viewerId)}</Text>
              <Text type="supporting" color="secondary">Now</Text>
            </VStack>
          </HStack>
          {spaces.length > 1 ? (
            <Selector label="Post in" isLabelHidden size="sm" value={target?.id ?? ''} onChange={v => v && setSpaceId(v)} options={spaces.map(s => ({value: s.id, label: `# ${s.name}`}))} />
          ) : (
            <Text type="supporting" color="secondary">{`# ${target?.name ?? ''}`}</Text>
          )}
        </HStack>
        <TextArea label="Post" isLabelHidden placeholder="Share something with the group" value={body} onChange={setBody} rows={3} hasAutoFocus />
        <HStack hAlign="end" gap={2}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            label="Post"
            isDisabled={!body.trim() || !target}
            onClick={() => {
              if (!target) return;
              onPost(body.trim(), target.id);
              setBody('');
              onClose();
            }}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

function AddSpace({isOpen, onClose, onAdded}: {isOpen: boolean; onClose: () => void; onAdded: (id: string) => void}) {
  const {data, update} = useStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState('everyone');
  return (
    <BottomSheet label="New space" isOpen={isOpen} onOpenChange={open => !open && onClose()} purpose="form" height="hug" padding={5}>
      <Stack gap={4}>
        <Heading level={3}>New space</Heading>
        <TextInput label="Name" placeholder="For example Practice wins" value={name} onChange={setName} />
        <TextInput label="What it's for" value={description} onChange={setDescription} />
        <Selector
          label="Who can see it"
          value={audience}
          onChange={v => setAudience(v ?? 'everyone')}
          options={[{value: 'everyone', label: 'Everyone'}, ...data.cohorts.map(c => ({value: c.id, label: `${c.name} only`}))]}
        />
        <HStack hAlign="end" gap={2}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            label="Create space"
            isDisabled={!name.trim()}
            onClick={() => {
              const id = newId('sp');
              update(draft => void draft.spaces.push({id, name: name.trim(), description: description.trim(), cohortId: audience === 'everyone' ? null : audience}));
              setName('');
              setDescription('');
              onAdded(id);
              onClose();
            }}
          />
        </HStack>
      </Stack>
    </BottomSheet>
  );
}
