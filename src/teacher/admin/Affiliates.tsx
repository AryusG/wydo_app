import {Heading} from '@astryxdesign/core/Heading';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {Table} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {monthlyValue, referralsOf} from '../../data/access';
import {useStore} from '../../data/store';

const rates = [0, 10, 20, 30, 40, 50];
export const money = (n: number) => n.toLocaleString(undefined, {style: 'currency', currency: 'USD', maximumFractionDigits: n % 1 ? 2 : 0});

/** Students earn a share of every payment from friends they invite, for as long as those friends stay. */
export function Affiliates() {
  const {data, update} = useStore();
  const value = monthlyValue(data);
  const rows = data.students
    .map(s => ({student: s, ...referralsOf(data, s)}))
    .filter(r => r.friends.length > 0)
    .sort((a, b) => b.friends.length - a.friends.length);

  return (
    <VStack gap={8}>
      <VStack gap={1}>
        <Heading level={1}>Affiliates</Heading>
        <Text color="secondary">Reward students for inviting friends with a commission on every payment, every month the friend stays.</Text>
      </VStack>
      <RadioList label="Commission" isLabelHidden value={String(data.affiliateRate)} onChange={v => update(d => void (d.affiliateRate = Number(v)))}>
        {rates.map(r => (
          <RadioListItem key={r} value={String(r)} label={r === 0 ? 'Off' : r === 40 ? '40% (most effective)' : `${r}%`} />
        ))}
      </RadioList>
      {data.affiliateRate > 0 && value === 0 && (
        <Text color="secondary">Joining is free right now, so there's nothing to share yet. Set a price under Pricing and commissions start.</Text>
      )}
      <VStack gap={3}>
        <Text weight="semibold">Top inviters</Text>
        {rows.length === 0 ? (
          <Text color="secondary">Nobody has invited a friend yet.</Text>
        ) : (
          <Table
            data={rows}
            idKey={r => r.student.id}
            columns={[
              {key: 'name', header: 'Student', renderCell: r => r.student.name},
              {key: 'friends', header: 'Friends joined', align: 'end', renderCell: r => String(r.friends.length)},
              {key: 'month', header: 'Per month', align: 'end', renderCell: r => money(r.perMonth)},
              {key: 'earned', header: 'Earned so far', align: 'end', renderCell: r => money(r.earned)},
            ]}
          />
        )}
      </VStack>
    </VStack>
  );
}
