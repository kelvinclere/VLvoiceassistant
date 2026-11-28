import { useEffect, useRef } from 'react';
import { Check, ChevronRight, ChevronLeft, Volume2 } from 'lucide-react';
import type { LabActivity } from '../../types/activities.js';
import { SignLanguageToggle, SignLanguageWindow, type SignSegment } from '../../../shared/sign-language';

type PanelState = 'open' | 'collapsed' | 'hidden';

interface ProcedurePanelProps {
  activity: LabActivity;
  stepsProgress: boolean[];
  activeStep?: number;
  /** Step (1-based) the voice assistant is reading aloud right now. */
  readingStep?: number | null;
  panelState: PanelState;
  setPanelState: (state: PanelState) => void;
  onNextActivity?: () => void;
  onPreviousActivity?: () => void;
  /** Sign language interpreter shown with the instructions (omit to leave it out). */
  signLanguage?: {
    enabled: boolean;
    onEnabledChange: (enabled: boolean) => void;
    segments: SignSegment[];
    /** Changes when the learner moves to another step, so the window switches clip. */
    followKey: string;
  };
}

export default function ProcedurePanel({
  activity,
  stepsProgress = [],
  activeStep,
  readingStep,
  panelState,
  setPanelState,
  onNextActivity,
  onPreviousActivity,
  signLanguage,
}: ProcedurePanelProps) {
  const stepsRef = useRef<HTMLDivElement | null>(null);

  // Keep the step being read aloud in view.
  useEffect(() => {
    if (!readingStep) return;
    stepsRef.current
      ?.querySelector(`[data-step-index="${readingStep - 1}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [readingStep]);

  // With the sign language window open there is less room for the steps, so keep the
  // current step at the top of the list (scrolling only the list, never the page).
  const kslOn = !!signLanguage?.enabled;
  const focusStep = readingStep ?? activeStep;
  useEffect(() => {
    if (!kslOn || panelState !== 'open' || !focusStep) return;
    const scroller = stepsRef.current;
    const step = scroller?.querySelector<HTMLElement>(`[data-step-index="${focusStep - 1}"]`);
    if (!scroller || !step) return;
    scroller.scrollTop += step.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 4;
  }, [kslOn, focusStep, panelState, activity.id]);

  if (panelState === 'hidden') {
    return null;
  }

  const isCompleted = stepsProgress.length > 0 && stepsProgress.every(Boolean);

  const currentStepIdx = stepsProgress.findIndex((stepComplete) => !stepComplete);
  const trackedStep = typeof activeStep === 'number' && activeStep > 0 && activeStep <= activity.steps.length
    ? activeStep - 1
    : null;
  const currentStep = trackedStep ?? (currentStepIdx === -1
    ? (stepsProgress.length > 0 ? stepsProgress.length : 0)
    : currentStepIdx);

  const signWindow = signLanguage?.enabled ? (
    <SignLanguageWindow
      segments={signLanguage.segments}
      defaultSegmentId="step"
      followKey={signLanguage.followKey}
      onHide={() => signLanguage.onEnabledChange(false)}
    />
  ) : null;

  if (panelState === 'collapsed') {
    return (
      <>
      <div
        className="left-panel panel-collapsed"
        style={{
          width: '48px',
          background: 'white',
          borderRight: '1px solid #e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '8px 0',
          gap: '8px',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={() => setPanelState('open')}
          aria-label="Expand procedure panel"
          className="brand-button"
          style={{
            border: 'none',
            borderRadius: 6,
            width: 32,
            height: 32,
            padding: 0,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ChevronRight size={16} />
        </button>
        <div
          style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            background: isCompleted ? '#16a34a' : '#2563eb',
            border: '2px solid #2563eb',
          }}
          title={activity.label}
        />
      </div>
      {signWindow && <div className="ksl-floating-slot">{signWindow}</div>}
      </>
    );
  }

  return (
    <div
      className={`procedure-panel-open ${signWindow ? 'has-ksl' : ''}`}
      style={{
        width: 'clamp(18rem, 20vw, 22rem)',
        minWidth: 'min(280px, 82vw)',
        height: '100%',
        background: 'white',
        display: 'flex',
        flexDirection: 'column',
        borderRight: '1px solid #e2e8f0',
        fontFamily: 'Inter, sans-serif',
        boxShadow: '4px 0 10px rgba(0,0,0,0.02)',
        flexShrink: 0,
        zIndex: 10,
      }}
    >
      <div
        style={{
          background: '#f8fafc',
          padding: '16px',
          borderBottom: '1px solid #e2e8f0',
          fontWeight: '700',
          color: '#0f172a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '1.1rem',
        }}
      >
        <span>PROCEDURE</span>
        <button
          type="button"
          onClick={() => setPanelState('collapsed')}
          aria-label="Collapse procedure panel"
          className="brand-button"
          style={{
            border: 'none',
            borderRadius: 6,
            width: 32,
            height: 32,
            padding: 0,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ChevronLeft size={16} />
        </button>
      </div>

      {signLanguage && (
        <div className="flex justify-end border-b border-slate-200 bg-white px-3 py-1.5">
          <SignLanguageToggle enabled={signLanguage.enabled} onChange={signLanguage.onEnabledChange} />
        </div>
      )}
      <div ref={stepsRef} style={{ flex: 1, overflowY: 'auto', minHeight: '6rem' }}>
        <div
          style={{
            padding: '14px 16px',
            borderBottom: '2px solid #f59e0b',
            background: '#fff7ed',
            color: '#9a3412',
            fontSize: '0.95rem',
            fontWeight: 800,
            lineHeight: 1.35,
            textTransform: 'uppercase',
          }}
        >
          {activity.label}
        </div>
        <div style={{ background: 'white', padding: '18px 18px 8px' }}>
          <div className="flex flex-col">
            {activity.steps.map((step, stepIndex) => {
              const isStepCompleted = stepsProgress[stepIndex];
              const isStepActive = stepIndex === currentStep;
              const isBeingRead = readingStep === stepIndex + 1;

              return (
                <div
                  key={step.id ?? stepIndex}
                  data-step-index={stepIndex}
                  className={`relative flex gap-3 pb-3 ${isBeingRead ? 'rounded-md bg-blue-50 outline outline-2 outline-offset-2 outline-blue-500' : ''}`}
                  aria-current={isBeingRead ? 'step' : undefined}
                >
                  {stepIndex < activity.steps.length - 1 && (
                    <div className={`absolute left-[0.6875rem] top-6 h-[calc(100%-0.75rem)] w-0.5 ${
                      isStepCompleted ? 'bg-emerald-500' : 'bg-slate-200'
                    }`} />
                  )}
                  <div className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[0.65rem] font-black ${
                    isStepCompleted
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : isStepActive
                        ? 'border-orange-500 bg-orange-50 text-orange-700'
                        : 'border-slate-300 bg-white text-slate-400'
                  }`}>
                    {isStepCompleted ? <Check size={13} strokeWidth={3} /> : stepIndex + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                  {isBeingRead && (
                    <div className="mb-1 flex items-center gap-1 text-[0.7rem] font-black uppercase tracking-wide text-blue-700">
                      <Volume2 size={13} aria-hidden="true" /> Reading aloud: say “okay” or “yes” to do this step
                    </div>
                  )}
                  <span
                    style={{
                      color: isStepCompleted ? '#15803d' : isStepActive ? '#000000' : '#64748b',
                      fontSize: isStepActive ? '1.36rem' : '1.24rem',
                      fontWeight: isStepActive ? 800 : 500,
                      lineHeight: 1.3,
                    }}
                  >
                    {step.txt}
                  </span>
                  {isStepActive && step.hint && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '9px 10px',
                      borderLeft: '3px solid #f59e0b',
                      background: '#fffbeb',
                      color: '#000000',
                      fontSize: '1.18rem',
                      lineHeight: 1.4,
                    }}
                  >
                    {step.hint}
                  </div>
                  )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {signWindow && <div className="procedure-ksl-dock">{signWindow}</div>}
      {(onPreviousActivity || onNextActivity) && (
        <div
          style={{
            marginTop: 'auto',
            padding: '20px 16px 24px',
            display: 'flex',
            gap: 8,
            justifyContent: onPreviousActivity && !onNextActivity ? 'flex-start' : onNextActivity && !onPreviousActivity ? 'flex-end' : 'center',
            borderTop: '1px solid #e2e8f0',
            background: 'white',
          }}
        >
          {onPreviousActivity && (
            <button
              type="button"
              className={activity.id === 'activity-2' ? '' : 'brand-button'}
              onClick={onPreviousActivity}
              style={{
                minWidth: 92,
                fontWeight: 700,
                minHeight: 32,
                borderRadius: 6,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                ...(activity.id === 'activity-2' ? {
                  background: '#fff7ed',
                  border: '1px solid #fdba74',
                  color: '#c2410c',
                } : {}),
              }}
            >
              <ChevronLeft size={16} />
              BACK
            </button>
          )}
          {onNextActivity && (
            <button
              type="button"
              className="brand-button border"
              onClick={onNextActivity}
              style={{
                minWidth: 92,
                fontWeight: 700,
                minHeight: 32,
                borderRadius: 6,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              NEXT
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
