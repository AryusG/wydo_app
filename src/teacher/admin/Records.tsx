import {useState} from 'react';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {certificatesOf, formatDate, hasReachedOutcome} from '../../data/record';
import {newId, useStore} from '../../data/store';
import type {Certificate, Student} from '../../data/types';
import {CertificateList, PrintableCertificate, Transcript} from '../../shared/Record';

/**
 * Transcripts and certificates. Every student's record, the certificates
 * issued, and a way to issue or take one back by hand.
 */
export function Records() {
  const {data} = useStore();
  const [studentId, setStudentId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Certificate | null>(null);
  const certs = [...(data.certificates ?? [])].sort((a, b) => b.issuedAt - a.issuedAt);
  const student = data.students.find(s => s.id === studentId) ?? null;
  const viewingStudent = viewing ? data.students.find(s => s.id === viewing.studentId) : null;

  return (
    <VStack gap={8}>
      <VStack gap={1}>
        <Heading level={1}>Records</Heading>
        <Text color="secondary">Each student's transcript, and their certificates. Reaching the outcome issues one on its own. You can issue others by hand.</Text>
      </VStack>

      <VStack gap={3}>
        <Heading level={2}>Students</Heading>
        <List edge="flush">
          {data.students.map(s => {
            const count = certificatesOf(data, s.id).length;
            const where = hasReachedOutcome(data, s) ? 'Reached the outcome' : `${data.stages[s.stageIndex]?.title ?? 'Stage'} · ${s.completedLessonIds.length} lessons done`;
            return (
              <Item
                key={s.id}
                label={s.name}
                description={`${where}${count ? ` · ${count} certificate${count === 1 ? '' : 's'}` : ''}`}
                startContent={<Avatar name={s.name} size="md" tooltip={false} />}
                endContent={<Icon icon="chevronRight" color="secondary" />}
                onClick={() => setStudentId(s.id)}
              />
            );
          })}
        </List>
      </VStack>

      <VStack gap={3}>
        <Heading level={2}>Issued</Heading>
        {certs.length ? (
          <List edge="flush">
            {certs.map(c => (
              <Item
                key={c.id}
                label={`${data.students.find(s => s.id === c.studentId)?.name ?? 'Former student'} · ${c.title}`}
                description={`${formatDate(c.issuedAt)} · ${c.issuedBy === 'auto' ? 'Issued on reaching the outcome' : 'Issued by you'}`}
                onClick={() => setViewing(c)}
              />
            ))}
          </List>
        ) : (
          <Text color="secondary">None yet.</Text>
        )}
      </VStack>

      <Dialog isOpen={student != null} onOpenChange={o => !o && setStudentId(null)} width={560} padding={5}>
        {student && <StudentRecord student={student} onClose={() => setStudentId(null)} onView={setViewing} />}
      </Dialog>
      <Dialog isOpen={viewing != null && viewingStudent != null} onOpenChange={o => !o && setViewing(null)} width={560} padding={5}>
        {viewing && viewingStudent && (
          <VStack gap={4}>
            <HStack hAlign="end">
              <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={() => setViewing(null)} />
            </HStack>
            <PrintableCertificate cert={viewing} student={viewingStudent} />
          </VStack>
        )}
      </Dialog>
    </VStack>
  );
}

function StudentRecord({student, onClose, onView}: {student: Student; onClose: () => void; onView: (cert: Certificate) => void}) {
  const {data, update} = useStore();
  const [isIssuing, setIsIssuing] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const certs = certificatesOf(data, student.id);

  return (
    <VStack gap={6}>
      <HStack hAlign="between" vAlign="center">
        <Heading level={2}>{student.name}</Heading>
        <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={onClose} />
      </HStack>

      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={3}>Certificates</Heading>
          {!isIssuing && <Button size="sm" label="Issue certificate" onClick={() => setIsIssuing(true)} />}
        </HStack>
        {isIssuing && <IssueForm student={student} onDone={() => setIsIssuing(false)} />}
        {certs.length ? (
          <CertificateList
            certs={certs}
            onOpen={onView}
            endContent={c =>
              revokingId === c.id ? (
                <HStack gap={1}>
                  <Button size="sm" variant="ghost" label="Keep" onClick={() => setRevokingId(null)} />
                  <Button
                    size="sm"
                    variant="destructive"
                    label="Revoke"
                    onClick={() => {
                      update(d => void (d.certificates = d.certificates.filter(x => x.id !== c.id)));
                      setRevokingId(null);
                    }}
                  />
                </HStack>
              ) : (
                <Button size="sm" variant="ghost" label="Revoke" onClick={() => setRevokingId(c.id)} />
              )
            }
          />
        ) : (
          !isIssuing && <Text color="secondary">None yet.</Text>
        )}
      </VStack>

      <VStack gap={3}>
        <Heading level={3}>Transcript</Heading>
        <Transcript student={student} />
      </VStack>
    </VStack>
  );
}

/** Issue a certificate by hand: for the outcome, a stage, or anything you name. */
function IssueForm({student, onDone}: {student: Student; onDone: () => void}) {
  const {data, update} = useStore();
  const [what, setWhat] = useState<string>('outcome');
  const [custom, setCustom] = useState('');
  const [note, setNote] = useState('');
  const stage = data.stages.find(s => s.id === what);
  const title = what === 'outcome' ? data.outcome.title : what === 'custom' ? custom.trim() : stage?.title ?? '';

  return (
    <VStack gap={3}>
      <Selector
        label="Certificate for"
        value={what}
        onChange={v => v && setWhat(v)}
        options={[
          {value: 'outcome', label: `The outcome: ${data.outcome.title}`},
          ...data.stages.map(s => ({value: s.id, label: `Passing ${s.title}`})),
          {value: 'custom', label: 'Something else'},
        ]}
      />
      {what === 'custom' && <TextInput label="What it's for" placeholder="e.g. First performance" value={custom} onChange={setCustom} />}
      <TextArea label="A note (optional)" value={note} onChange={setNote} rows={2} />
      <HStack hAlign="end" gap={2}>
        <Button variant="ghost" label="Cancel" onClick={onDone} />
        <Button
          variant="primary"
          label="Issue"
          isDisabled={!title}
          onClick={() => {
            update(d => {
              d.certificates ??= [];
              d.certificates.push({
                id: newId('cert'),
                studentId: student.id,
                kind: what === 'outcome' ? 'outcome' : what === 'custom' ? 'custom' : 'stage',
                stageId: stage?.id,
                title,
                note: note.trim(),
                issuedAt: Date.now(),
                issuedBy: 'teacher',
                isSeen: false,
              });
            });
            onDone();
          }}
        />
      </HStack>
    </VStack>
  );
}
