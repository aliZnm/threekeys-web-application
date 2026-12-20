import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useI18n } from '../hooks/useI18n'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { hasWebGL } from '../lib/device'
import type { ChestMood, ChestPhase, ChestStyle } from '../types'
import type { ChestStageProps } from './three/ChestStage'
import { ChestIllustration, type ChestVisualState } from './ui/ChestIllustration'
import { ErrorBoundary } from './ui/ErrorBoundary'

const ChestStage = lazy(() => import('./three/ChestStage'))

type Props = Omit<ChestStageProps, 'label' | 'reducedMotion' | 'onContextLost'> & { label?: string }

function visualState(phase: ChestPhase, mood: ChestMood): ChestVisualState {
  if (phase === 'open') return mood === 'solved' ? 'solved' : mood === 'dim' ? 'failed' : 'opened'
  return mood === 'glow' ? 'unopened' : 'closed'
}

/** Static/CSS chest used without WebGL, while three.js loads, or after a GPU failure. */
function FallbackChest({ style, phase, mood = 'normal', className = '', onPhaseDone, label }: Props & { label: string }) {
  const reduced = useReducedMotion()
  const done = useRef(onPhaseDone)
  done.current = onPhaseDone
  useEffect(() => {
    const id = window.setTimeout(() => done.current?.(phase), reduced ? 0 : phase === 'seal' ? 1100 : 650)
    return () => window.clearTimeout(id)
  }, [phase, reduced])
  const vanishing = phase === 'seal' || phase === 'vanished'
  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div
        className={`w-[min(78%,360px)] transition-all duration-1000 ease-in ${vanishing ? 'scale-0 rotate-12 opacity-0' : 'scale-100 opacity-100'} ${mood === 'dim' ? '' : 'animate-glow'}`}
      >
        <ChestIllustration style={style} state={visualState(phase, mood)} label={label} className="w-full animate-float" />
      </div>
    </div>
  )
}

/**
 * Chooses between the lazy-loaded WebGL scene and the static fallback.
 * Flows that wait for `onPhaseDone` keep working in both modes.
 */
export function ChestViewport(props: Props) {
  const { t } = useI18n()
  const reduced = useReducedMotion()
  const [webgl] = useState(hasWebGL)
  const [failed, setFailed] = useState(false)
  const label = props.label ?? t('chest.canvasLabel')
  const fallback = <FallbackChest {...props} label={label} />
  if (!webgl || failed) return fallback
  return (
    <ErrorBoundary fallback={fallback}>
      <Suspense fallback={<FallbackChest {...props} label={label} onPhaseDone={undefined} />}>
        <ChestStage {...props} label={label} reducedMotion={reduced} onContextLost={() => setFailed(true)} />
      </Suspense>
    </ErrorBoundary>
  )
}

export type { ChestStyle }
