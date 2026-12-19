import type {ReactNode} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {usePreviewBar} from './previewBar';
import '../guide/motion.css';

type Props = {
  children: ReactNode;
  /** Changes whenever the screen's content changes, so it animates in. */
  screenKey?: string;
  /** forward slides in from the right, back from the left, up rises. */
  direction?: 'forward' | 'back' | 'up';
  /** 0 to 1. Shown as a thin bar at the top, like a lesson in progress. */
  progress?: number;
  onBack?: () => void;
  onClose?: () => void;
  primaryLabel?: string;
  onPrimary?: () => void;
  isPrimaryDisabled?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** A small action at the end of the top bar, such as the map. */
  headerEnd?: ReactNode;
  /** Extra quiet actions under the main button, such as going deeper. */
  footerExtra?: ReactNode;
};

/**
 * A full-screen moment with one job: a bar that shows how far along you are,
 * the content, and one big button at the bottom. No tabs, no menus.
 */
export function FocusScreen({children, screenKey, direction = 'forward', progress, onBack, onClose, primaryLabel, onPrimary, isPrimaryDisabled, secondaryLabel, onSecondary, footerExtra, headerEnd}: Props) {
  const previewBar = usePreviewBar();
  const hasFooter = primaryLabel || footerExtra || secondaryLabel;
  return (
    <Layout
      contentWidth={520}
      header={
        <VStack>
          {previewBar}
          <LayoutHeader padding={4}>
            <HStack gap={3} vAlign="center" minHeight={40}>
              {onClose ? (
                <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={onClose} />
              ) : onBack ? (
                <IconButton variant="ghost" label="Back" icon={<Icon icon="chevronLeft" />} onClick={onBack} />
              ) : null}
              {progress != null && (
                <StackItem size="fill">
                  <ProgressBar label="Progress" isLabelHidden value={Math.round(progress * 100)} />
                </StackItem>
              )}
              {progress == null && headerEnd && <StackItem size="fill" />}
              {headerEnd}
            </HStack>
          </LayoutHeader>
        </VStack>
      }
      content={
        <LayoutContent padding={5}>
          <VStack key={screenKey} className={`wydo-in-${direction}`}>
            {children}
          </VStack>
        </LayoutContent>
      }
      footer={
        hasFooter ? (
          <LayoutFooter padding={5}>
            <VStack gap={2} key={screenKey} className="wydo-in-up">
              {primaryLabel && onPrimary && (
                <Button variant="primary" size="lg" width="100%" label={primaryLabel} isDisabled={isPrimaryDisabled} onClick={onPrimary} />
              )}
              {secondaryLabel && onSecondary && <Button variant="ghost" size="sm" width="100%" label={secondaryLabel} onClick={onSecondary} />}
              {footerExtra}
            </VStack>
          </LayoutFooter>
        ) : undefined
      }
    />
  );
}
