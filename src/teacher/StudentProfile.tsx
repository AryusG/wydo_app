import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {findStudent} from '../data/access';
import {useStore} from '../data/store';
import {AccessEditor} from './AccessEditor';
import {StudentBilling, StudentContact} from './StudentBilling';
import {StudentRecordPanel} from './admin/Records';
import {RecordingsPage} from './RecordingsPage';

export type ProfileTab = 'access' | 'progress' | 'billing' | 'contact';

/**
 * One place for everything about a student: what they can see (Access), their record and certificates (Progress),
 * where they stand with payment (Billing), and their and their parent's
 * details (Contact). Opened from Students and from Sales.
 */
export function StudentProfile({studentId, initialTab = 'access', onClose, onPreview}: {studentId: string | null; initialTab?: ProfileTab; onClose: () => void; onPreview?: (studentId: string) => void}) {
  const {data} = useStore();
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const student = studentId ? findStudent(data, studentId) : undefined;
  return (
    <Dialog isOpen={studentId != null} onOpenChange={open => !open && onClose()} width={520} padding={5}>
      {student && (
        <VStack gap={5}>
          <HStack hAlign="between" vAlign="center">
            <Heading level={2}>{student.name}</Heading>
            <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={onClose} />
          </HStack>
          <TabList value={tab} onChange={v => setTab(v as ProfileTab)} layout="fill" edge="bleed" hasDivider>
            <Tab value="access" label="Access" />
            <Tab value="progress" label="Progress" />
            <Tab value="billing" label="Billing" />
            <Tab value="contact" label="Contact" />
          </TabList>
          {tab === 'access' && <AccessEditor key={student.id} studentId={student.id} onRemoved={onClose} />}
          {tab === 'progress' && (
            <VStack gap={6}>
              <StudentRecordPanel key={student.id} studentId={student.id} />
              <VStack gap={3}>
                <Heading level={3}>Recordings</Heading>
                <RecordingsPage studentId={student.id} />
              </VStack>
            </VStack>
          )}
          {tab === 'billing' && <StudentBilling key={student.id} studentId={student.id} />}
          {tab === 'contact' && <StudentContact key={student.id} studentId={student.id} />}
          {onPreview && (
            <Button
              variant="ghost"
              label="Preview as this student"
              onClick={() => {
                const id = student.id;
                onClose();
                onPreview(id);
              }}
            />
          )}
        </VStack>
      )}
    </Dialog>
  );
}
