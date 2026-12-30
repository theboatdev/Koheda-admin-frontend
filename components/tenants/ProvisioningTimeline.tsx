'use client';

import type { ProvisioningStep } from '@/lib/platform';
import { Icon } from './ui';

/** Setup steps as a vertical timeline: done, running, failed, waiting. */
export function ProvisioningTimeline({ steps }: { steps: Array<Pick<ProvisioningStep, 'key' | 'label' | 'status' | 'error'>> }) {
  return (
    <ol className="relative">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const dot = {
          done: 'bg-emerald-400/15 text-emerald-300',
          running: 'bg-kohedha-yellow/15 text-kohedha-yellow',
          failed: 'bg-kohedha-red/20 text-red-300',
          pending: 'bg-white/5 text-gray-600',
        }[step.status];
        return (
          <li key={step.key} className="relative flex gap-3 pb-4 last:pb-0">
            {!last && (
              <span
                className={`absolute left-[11px] top-6 h-[calc(100%-16px)] w-px ${step.status === 'done' ? 'bg-emerald-400/25' : 'bg-white/10'}`}
                aria-hidden
              />
            )}
            <span className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${dot}`}>
              {step.status === 'done' ? (
                Icon.check
              ) : step.status === 'failed' ? (
                '!'
              ) : step.status === 'running' ? (
                <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
              )}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={`text-sm ${step.status === 'pending' ? 'text-gray-600' : 'text-gray-200'}`}>{step.label}</p>
              {step.error && <p className="mt-0.5 text-xs text-red-300">{step.error}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
