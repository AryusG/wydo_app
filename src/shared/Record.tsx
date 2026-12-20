import {useEffect, useState, type ReactNode} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {welcome} from '../content/welcome';
import {lookOf} from '../data/access';
import {certificateCode, formatDate, transcriptOf} from '../data/record';
import {useStore} from '../data/store';
import type {Certificate, Student} from '../data/types';
import {Nova} from '../guide/Nova';
import {FlagIcon, LockIcon} from './icons';
import './record.css';

const kindLine = (cert: Certificate) => (cert.kind === 'outcome' ? 'has reached' : cert.kind === 'stage' ? 'has passed' : 'is recognised for');

/** The certificate itself, as it prints. */
export function CertificateView({cert, student}: {cert: Certificate; student: Student}) {
  return (
    <Card padding={8} elevation="low" className="certificate">
      <VStack gap={5} hAlign="center">
        <Text type="supporting" weight="semibold" color="accent" className="certificate-brand">WYDO</Text>
        <Nova look={lookOf(student)} isHeadOnly isStill size={64} />
        <VStack gap={2} hAlign="center">
          <Text color="secondary" justify="center">Certificate of achievement</Text>
          <Heading level={2} type="display-3" justify="center">{student.name}</Heading>
          <Text color="secondary" justify="center">{kindLine(cert)}</Text>
          <Heading level={3} justify="center">{cert.title}</Heading>
          {cert.note && <Text color="secondary" justify="center">{cert.note}</Text>}
        </VStack>
        <HStack gap={6} hAlign="center" wrap="wrap">
          <VStack gap={0.5} hAlign="center">
            <Text type="supporting" weight="semibold">{formatDate(cert.issuedAt)}</Text>
            <Text type="supporting" color="secondary">Date</Text>
          </VStack>
          <VStack gap={0.5} hAlign="center">
            <Text type="supporting" weight="semibold">{welcome.teacherName || 'Teacher'}</Text>
            <Text type="supporting" color="secondary">Teacher</Text>
          </VStack>
          <VStack gap={0.5} hAlign="center">
            <Text type="supporting" weight="semibold">{certificateCode(cert)}</Text>
            <Text type="supporting" color="secondary">Certificate no.</Text>
          </VStack>
        </HStack>
      </VStack>
    </Card>
  );
}

/** A certificate with a button that prints just it (or saves it as a PDF from the print dialog). */
export function PrintableCertificate({cert, student}: {cert: Certificate; student: Student}) {
  const [isPrinting, setIsPrinting] = useState(false);
  useEffect(() => {
    if (!isPrinting) return;
    document.body.classList.add('wydo-printing');
    const done = () => {
      document.body.classList.remove('wydo-printing');
      setIsPrinting(false);
    };
    window.addEventListener('afterprint', done, {once: true});
    try {
      window.print();
    } catch {
      done();
    }
    return () => window.removeEventListener('afterprint', done);
  }, [isPrinting]);
  return (
    <VStack gap={3}>
      <Stack className={isPrinting ? 'wydo-print-target' : undefined}>
        <CertificateView cert={cert} student={student} />
      </Stack>
      <HStack hAlign="center">
        <Button size="sm" variant="ghost" label="Print or save as PDF" onClick={() => setIsPrinting(true)} />
      </HStack>
    </VStack>
  );
}

/** One row per certificate. */
export function CertificateList({certs, onOpen, endContent}: {certs: Certificate[]; onOpen: (cert: Certificate) => void; endContent?: (cert: Certificate) => ReactNode}) {
  return (
    <List edge="flush">
      {certs.map(cert => (
        <Item
          key={cert.id}
          label={cert.title}
          description={`${cert.kind === 'outcome' ? 'Outcome' : cert.kind === 'stage' ? 'Stage' : 'Certificate'} · ${formatDate(cert.issuedAt)}`}
          startContent={<Icon icon={FlagIcon} color="primary" />}
          endContent={endContent?.(cert)}
          onClick={() => onOpen(cert)}
        />
      ))}
    </List>
  );
}

/**
 * The transcript: every stage in order, with the lessons finished in it and
 * when. Stages ahead show only their name, so nothing is given away early.
 */
export function Transcript({student}: {student: Student}) {
  const {data} = useStore();
  const stages = transcriptOf(data, student);
  return (
    <VStack gap={6}>
      {stages.map(({stage, index, status, passedAt, courses}) => (
        <VStack key={stage.id} gap={2}>
          <HStack hAlign="between" vAlign="center" gap={3}>
            <Heading level={3}>{status === 'ahead' ? `Stage ${index + 1}` : stage.title}</Heading>
            <Text type="supporting" weight="semibold" color={status === 'passed' ? 'primary' : 'secondary'}>
              {status === 'passed' ? (passedAt ? `Passed ${formatDate(passedAt)}` : 'Passed') : status === 'current' ? 'In progress' : 'Not yet'}
            </Text>
          </HStack>
          {status !== 'ahead' &&
            courses.map(({course, lessons, deeper}) => {
              const done = lessons.filter(l => l.isDone).length;
              return (
                <List key={course.id} edge="flush" header={<Text type="supporting" color="secondary">{course.title} · {done} of {lessons.length}</Text>}>
                  {lessons.map(({lesson, isDone, doneAt}) => (
                    <Item
                      key={lesson.id}
                      label={lesson.title}
                      startContent={<Icon icon={isDone ? 'check' : LockIcon} size="sm" color={isDone ? 'primary' : 'disabled'} />}
                      endContent={<Text type="supporting" color="secondary">{isDone ? (doneAt ? formatDate(doneAt) : 'Done') : ''}</Text>}
                    />
                  ))}
                  {deeper > 0 && <Item label={`Went deeper on ${deeper} sub-topic${deeper === 1 ? '' : 's'}`} startContent={<Icon icon="check" size="sm" color="primary" />} />}
                </List>
              );
            })}
          {status !== 'ahead' && courses.length === 0 && <Text type="supporting" color="secondary">Nothing to take in this stage yet.</Text>}
        </VStack>
      ))}
    </VStack>
  );
}
