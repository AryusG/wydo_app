import {useState, type CSSProperties} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Heading} from '@astryxdesign/core/Heading';
import {Link} from '@astryxdesign/core/Link';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Logo} from '../shared/Logo';
import {useAuth} from './session';

type View = 'signIn' | 'signUp' | 'forgot' | 'sent' | 'confirm';

// A standalone page paints its own background; the column shrinks on phones.
const pageStyle: CSSProperties = {minHeight: '100dvh', backgroundColor: 'var(--color-background-body)'};
const columnStyle: CSSProperties = {width: '100%', maxWidth: 400};

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** Sign in, create an account, or reset a password. One card, one thing at a time. */
export function AuthPage() {
  const auth = useAuth();
  const [view, setView] = useState<View>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const go = (next: View) => {
    setError(null);
    setView(next);
  };
  const run = async (job: () => Promise<void>) => {
    setIsBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setIsBusy(false);
    }
  };

  const submit = () =>
    run(async () => {
      if (!isEmail(email)) return setError('Enter your email address.');
      if (view === 'forgot') {
        const err = await auth.sendReset(email);
        return err ? setError(err) : go('sent');
      }
      if (password.length < 8) return setError('Use a password of at least 8 characters.');
      if (view === 'signIn') {
        const err = await auth.signIn(email, password);
        if (err) setError(err);
        return;
      }
      if (!name.trim()) return setError('Enter your name.');
      const res = await auth.signUp(name, email, password);
      if (res.error) setError(res.error);
      else if (res.needsConfirm) go('confirm');
    });

  const title = {signIn: 'Welcome back', signUp: 'Create your account', forgot: 'Reset your password', sent: 'Check your email', confirm: 'Check your email'}[view];
  const subtitle = {
    signIn: 'Sign in to carry on where you left off.',
    signUp: 'Use the email you gave us when you joined.',
    forgot: 'We’ll email you a link to choose a new one.',
    sent: `If there’s an account for ${email.trim()}, a reset link is on its way.`,
    confirm: `We sent a link to ${email.trim()}. Open it to finish signing up.`,
  }[view];

  return (
    <Center role="main" axis="both" padding={6} style={pageStyle}>
      <VStack gap={6} hAlign="center" style={columnStyle}>
        <Logo />
        <Card padding={8} width="100%">
          <VStack gap={5} hAlign="stretch">
            <VStack gap={1} hAlign="center">
              <Heading level={2} accessibilityLevel={1}>
                {title}
              </Heading>
              <Text color="secondary">
                {subtitle}
              </Text>
            </VStack>

            {auth.mode === 'demo' && (view === 'signIn' || view === 'signUp') && (
              <Banner status="info" title="Preview" description="Sign-in is pretend here: any email and password opens the admin view." />
            )}

            {view === 'sent' || view === 'confirm' ? (
              <Button label="Back to sign in" variant="secondary" onClick={() => go('signIn')} />
            ) : (
              <VStack gap={3}>
                {view === 'signUp' && <TextInput label="Your name" value={name} onChange={setName} size="lg" autoComplete="name" />}
                <TextInput label="Email" type="email" value={email} onChange={setEmail} size="lg" autoComplete="email" inputMode="email" autoCapitalize="none" onEnter={submit} />
                {view !== 'forgot' && (
                  <TextInput
                    label="Password"
                    type="password"
                    value={password}
                    onChange={setPassword}
                    size="lg"
                    autoComplete={view === 'signUp' ? 'new-password' : 'current-password'}
                    description={view === 'signUp' ? 'At least 8 characters.' : undefined}
                    onEnter={submit}
                  />
                )}
                {error && <Banner status="error" title={error} />}
                <Button
                  label={view === 'signIn' ? 'Sign in' : view === 'signUp' ? 'Create account' : 'Send reset link'}
                  variant="primary"
                  size="lg"
                  isLoading={isBusy}
                  onClick={submit}
                />
                {view === 'signIn' && (
                  <VStack hAlign="center">
                    <Link onClick={() => go('forgot')} size="sm">
                      Forgot your password?
                    </Link>
                  </VStack>
                )}
              </VStack>
            )}
          </VStack>
        </Card>
        {view === 'signIn' && (
          <Text color="secondary">
            New here? <Link onClick={() => go('signUp')}>Create an account</Link>
          </Text>
        )}
        {(view === 'signUp' || view === 'forgot') && (
          <Text color="secondary">
            Already have an account? <Link onClick={() => go('signIn')}>Sign in</Link>
          </Text>
        )}
      </VStack>
    </Center>
  );
}

/** Opened from a reset email: choose a new password. */
export function NewPasswordPage() {
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const save = async () => {
    if (password.length < 8) return setError('Use a password of at least 8 characters.');
    setIsBusy(true);
    const err = await auth.setPassword(password);
    setIsBusy(false);
    setError(err);
  };
  return (
    <Center role="main" axis="both" padding={6} style={pageStyle}>
      <VStack gap={6} hAlign="center" style={columnStyle}>
        <Logo />
        <Card padding={8} width="100%">
          <VStack gap={5} hAlign="stretch">
            <Heading level={2} accessibilityLevel={1}>
              Choose a new password
            </Heading>
            <TextInput label="New password" type="password" value={password} onChange={setPassword} size="lg" autoComplete="new-password" description="At least 8 characters." onEnter={save} />
            {error && <Banner status="error" title={error} />}
            <Button label="Save password" variant="primary" size="lg" isLoading={isBusy} onClick={save} />
          </VStack>
        </Card>
      </VStack>
    </Center>
  );
}
