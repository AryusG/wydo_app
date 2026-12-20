import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {certificatesOf, hasReachedOutcome} from '../../data/record';
import {newId, useStore} from '../../data/store';
import type {Certificate, Student} from '../../data/types';
import {CertificateList, PrintableCertificate, Transcript} from '../../shared/Record';

/**
 * One student's progress record and certificates, inside their profile.
 * Reaching the outcome issues a certificate on its own; others can be issued by hand.
 */
export function StudentRecordPanel({studentId}: {studentId: string}) {
  const {data, update} = useStore();
  const [isIssuing, setIsIssuing] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Certificate | null>(null);
  const student = data.students.find(s => s.id === studentId);
  if (!student) return null;
  const certs = certificatesOf(data, student.id);

  return (
    <VStack gap={6}>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={3}>Certificates</Heading>
          {!isIssuing && <Button size="sm" label="Issue certificate" onClick={() => setIsIssuing(true)} />}
        </HStack>
        {isIssuing && <IssueForm student={student} onDone={() => setIsIssuing(false)} />}
        {certs.length ? (
          <CertificateList
            certs={certs}
            onOpen={setViewing}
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
          !isIssuing && <Text color="secondary">None yet. {hasReachedOutcome(data, student) ? '' : 'One is issued when they reach the outcome.'}</Text>
        )}
      </VStack>

      <VStack gap={3}>
        <Heading level={3}>Progress</Heading>
        <Transcript student={student} />
      </VStack>

      <Dialog isOpen={viewing != null} onOpenChange={o => !o && setViewing(null)} width={560} padding={5}>
        {viewing && (
          <VStack gap={4}>
            <HStack hAlign="end">
              <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={() => setViewing(null)} />
            </HStack>
            <PrintableCertificate cert={viewing} student={student} />
          </VStack>
        )}
      </Dialog>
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
