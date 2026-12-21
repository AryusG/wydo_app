import {useState} from 'react';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {certificatesOf} from '../data/record';
import {useStore} from '../data/store';
import type {Certificate, Student} from '../data/types';
import {Confetti} from '../guide/Confetti';
import {Guide} from '../guide/Guide';
import {voice} from '../guide/voice';
import {CertificateList, PrintableCertificate, Transcript} from '../shared/Record';
import {MyRecordings} from '../shared/Recordings';
import {FocusScreen} from './FocusScreen';

/** The student's record: their certificates, then everything they've finished, stage by stage. */
export function RecordScreen({student, onClose}: {student: Student; onClose: () => void}) {
  const {data} = useStore();
  const certs = certificatesOf(data, student.id);
  const [open, setOpen] = useState<Certificate | null>(null);
  return (
    <FocusScreen screenKey="record" direction="up" onClose={onClose}>
      <VStack gap={8} paddingBlockStart={2}>
        <VStack gap={1}>
          <Text color="secondary">Your record</Text>
          <Heading level={1}>What you've done</Heading>
        </VStack>
        <VStack gap={3}>
          <Heading level={2}>Certificates</Heading>
          {certs.length > 0 ? (
            <CertificateList certs={certs} onOpen={setOpen} />
          ) : (
            <Text color="secondary">Reach the outcome and your certificate lands here.</Text>
          )}
        </VStack>
        <VStack gap={3}>
          <Heading level={2}>Recordings</Heading>
          <MyRecordings student={student} emptyText="Takes you send your teacher show up here, with their notes." />
        </VStack>
        <VStack gap={3}>
          <Heading level={2}>Progress</Heading>
          <Transcript student={student} />
        </VStack>
      </VStack>
      <BottomSheet label="Certificate" isOpen={open != null} onOpenChange={o => !o && setOpen(null)} height="tall" padding={5}>
        {open && <PrintableCertificate cert={open} student={student} />}
      </BottomSheet>
    </FocusScreen>
  );
}

/** The moment a new certificate arrives: confetti, Nova, the certificate, one button. */
export function CertificateMoment({cert, student, onDone}: {cert: Certificate; student: Student; onDone: () => void}) {
  return (
    <FocusScreen screenKey={`cert-${cert.id}`} direction="up" primaryLabel="Keep going" onPrimary={onDone}>
      <Confetti count={120} />
      <VStack gap={6} paddingBlockStart={2}>
        <Guide mood="cheer" line={cert.kind === 'outcome' ? voice.certificateOutcome : voice.certificate} />
        <PrintableCertificate cert={cert} student={student} />
        <Text type="supporting" color="secondary" justify="center">It's kept in your record, on your journey page.</Text>
      </VStack>
    </FocusScreen>
  );
}
