'use client'

import {
  MAX_ARRIVAL_STEPS,
  MAX_PATH_POINTS,
  MAX_STEP_CAPTION_LENGTH
} from '@parkhop/core/constants'
import {
  type ArrivalStep,
  bayNumbers,
  type GuideBay,
  type GuidePoint
} from '@parkhop/core/parking'
import {
  Camera,
  LoaderCircle,
  Route,
  SquareDashed,
  Trash2,
  Undo2
} from 'lucide-react'
import { useRef, useState } from 'react'
import {
  addSpotPhotoAction,
  removeSpotPhotoAction
} from '~/app/(main)/actions/spots'
import { GuideOverlay } from '~/components/parking/guide-overlay'
import { Button } from '~/components/ui/button'
import { useFileDrop } from '~/hooks/use-file-drop'
import { cn } from '~/lib/cn'
import { useSafeActionMutation } from '~/lib/safe-action-client'
import { toastActionError, toastErrorMessage } from '~/lib/toast-message'
import { uploadImage } from './upload-image'

type Photo = { id: string; url: string | null }
type Tool = 'path' | 'bay'

/** Smallest bay you can draw, as a share of the photo, so a stray tap draws nothing. */
const MIN_BAY = 0.04

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/**
 * The arrival guide: up to four photos of the way in. On each, the host
 * taps along the route to draw an arrow and drags to outline parking bays,
 * which are numbered across the guide. Drivers see it after booking, with
 * their own bay filled in.
 */
export function ArrivalGuideEditor({
  spotId,
  spaces,
  photos,
  steps,
  onPhotos,
  onSteps
}: {
  spotId: string
  spaces: number
  photos: Photo[]
  steps: ArrivalStep[]
  onPhotos: (photos: Photo[], steps: ArrivalStep[]) => void
  onSteps: (steps: ArrivalStep[]) => void
}) {
  const [uploading, setUploading] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const numbers = bayNumbers(steps)
  const bayCount = steps.reduce((sum, step) => sum + step.bays.length, 0)

  const remove = useSafeActionMutation(removeSpotPhotoAction, {
    onSuccess: spot => {
      if (spot) onPhotos(spot.arrivalPhotos, spot.arrival)
    },
    onError: error =>
      toastActionError(error, 'The step was not removed. Try again.')
  })

  const drop = useFileDrop(
    files => {
      const room = MAX_ARRIVAL_STEPS - steps.length
      if (files.length > room) {
        toastErrorMessage(`A guide has up to ${MAX_ARRIVAL_STEPS} steps.`)
      }
      void (async () => {
        for (const file of files.slice(0, room)) await add(file)
      })()
    },
    !uploading && steps.length < MAX_ARRIVAL_STEPS
  )

  async function add(file: File) {
    setUploading(true)
    try {
      const image = await uploadImage(file)
      const added = await addSpotPhotoAction({
        spotId,
        image,
        kind: 'arrival'
      })
      if (!added?.data) {
        throw new Error(added?.serverError ?? 'Photo was not saved')
      }
      // Keep the marks already drawn; the new step arrives empty.
      const fresh = added.data.arrival.filter(
        step => !steps.some(own => own.photoId === step.photoId)
      )
      onPhotos(added.data.arrivalPhotos, [...steps, ...fresh])
    } catch (error) {
      toastErrorMessage(
        error instanceof Error && error.message.length < 140
          ? error.message
          : 'The photo did not upload. Try again.'
      )
    } finally {
      setUploading(false)
    }
  }

  function update(index: number, change: Partial<ArrivalStep>) {
    onSteps(
      steps.map((step, at) => (at === index ? { ...step, ...change } : step))
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-muted-foreground">
        Show drivers the way in. Add a photo for each turn, from the street to
        the space. Tap along the route to draw an arrow, and drag to outline
        each bay. Drivers see the guide only once they have booked, with their
        own bay filled in.
      </p>
      {spaces > 1 ? (
        <p className="bg-accent text-accent-foreground rounded-2xl p-3 text-sm font-medium">
          You have {spaces} spaces. Outline all {spaces} so each driver is sent
          to their own bay ({bayCount} of {spaces} outlined).
        </p>
      ) : null}

      {steps.map((step, index) => {
        const photo = photos.find(own => own.id === step.photoId)
        if (!photo?.url) return null
        return (
          <StepEditor
            key={step.photoId}
            index={index}
            url={photo.url}
            step={step}
            numbers={numbers[index] ?? []}
            canAddBay={bayCount < spaces}
            onChange={change => update(index, change)}
            removing={remove.isPending}
            onRemove={() => remove.mutate(step.photoId)}
          />
        )
      })}

      {steps.length < MAX_ARRIVAL_STEPS ? (
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInput.current?.click()}
          {...drop.dropProps}
          className={cn(
            'border-primary/30 text-primary hover:bg-card flex h-28 flex-col items-center justify-center gap-2 rounded-[1.5rem] border-2 border-dashed text-sm font-semibold transition-colors',
            drop.dragging && 'bg-accent border-primary'
          )}
        >
          {uploading ? (
            <LoaderCircle className="size-6 animate-spin" />
          ) : (
            <Camera className="size-6" />
          )}
          {uploading
            ? 'Uploading…'
            : drop.dragging
              ? 'Drop to add it'
              : steps.length
                ? 'Add the Next Step'
                : 'Add the First Photo'}
          {!uploading && !drop.dragging ? (
            <span className="text-muted-foreground hidden text-xs font-normal md:block">
              or drop a photo here
            </span>
          ) : null}
        </button>
      ) : null}
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={event => {
          const file = event.target.files?.[0]
          if (file) void add(file)
          event.target.value = ''
        }}
      />
    </div>
  )
}

function StepEditor({
  index,
  url,
  step,
  numbers,
  canAddBay,
  onChange,
  removing,
  onRemove
}: {
  index: number
  url: string
  step: ArrivalStep
  numbers: number[]
  canAddBay: boolean
  onChange: (change: Partial<ArrivalStep>) => void
  removing: boolean
  onRemove: () => void
}) {
  const [tool, setTool] = useState<Tool>('path')
  const [draft, setDraft] = useState<GuideBay | null>(null)
  const start = useRef<GuidePoint | null>(null)

  /** Where the pointer is, as a share of the photo. */
  function at(event: React.PointerEvent<HTMLDivElement>): GuidePoint {
    const box = event.currentTarget.getBoundingClientRect()
    return [
      clamp((event.clientX - box.left) / box.width),
      clamp((event.clientY - box.top) / box.height)
    ]
  }

  const rect = (a: GuidePoint, b: GuidePoint): GuideBay => ({
    x: Math.min(a[0], b[0]),
    y: Math.min(a[1], b[1]),
    w: Math.abs(a[0] - b[0]),
    h: Math.abs(a[1] - b[1])
  })

  function undo() {
    if (tool === 'path') onChange({ path: step.path.slice(0, -1) })
    else onChange({ bays: step.bays.slice(0, -1) })
  }

  const hint =
    tool === 'path'
      ? step.path.length >= MAX_PATH_POINTS
        ? 'That is the longest arrow. Undo a point to change it.'
        : step.path.length
          ? 'Tap where the route goes next. The arrow ends at your last tap.'
          : 'Tap where the route starts, then along the way.'
      : canAddBay
        ? 'Drag a box over each parking bay.'
        : 'Every space has a bay. Undo one to redraw it.'

  return (
    <section className="bg-card flex flex-col gap-3 rounded-[1.75rem] border p-3">
      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <h3 className="font-semibold">Step {index + 1}</h3>
        <Button
          variant="ghost"
          size="sm"
          disabled={removing}
          onClick={onRemove}
          className="text-destructive hover:text-destructive"
        >
          <Trash2 />
          Remove
        </Button>
      </div>

      <GuideOverlay
        src={url}
        alt={`Step ${index + 1} of the way in`}
        path={step.path}
        bays={draft ? [...step.bays, draft] : step.bays}
        bayNumbers={draft ? [...numbers, (numbers.at(-1) ?? 0) + 1] : numbers}
        className={cn(
          'aspect-[4/3] cursor-crosshair rounded-[1.25rem]',
          tool === 'bay' && 'touch-none'
        )}
        onPointerDown={event => {
          if (tool === 'path') {
            if (step.path.length < MAX_PATH_POINTS) {
              onChange({ path: [...step.path, at(event)] })
            }
            return
          }
          if (!canAddBay) return
          event.currentTarget.setPointerCapture(event.pointerId)
          start.current = at(event)
          setDraft(rect(start.current, start.current))
        }}
        onPointerMove={event => {
          if (tool === 'bay' && start.current) {
            setDraft(rect(start.current, at(event)))
          }
        }}
        onPointerUp={event => {
          if (tool !== 'bay' || !start.current) return
          const box = rect(start.current, at(event))
          start.current = null
          setDraft(null)
          if (box.w >= MIN_BAY && box.h >= MIN_BAY) {
            onChange({ bays: [...step.bays, box] })
          }
        }}
      />

      <div className="flex flex-wrap items-center gap-2 px-1">
        <div className="bg-secondary flex rounded-full p-1">
          <ToolButton on={tool === 'path'} onClick={() => setTool('path')}>
            <Route />
            Draw Arrow
          </ToolButton>
          <ToolButton on={tool === 'bay'} onClick={() => setTool('bay')}>
            <SquareDashed />
            Mark Bays
          </ToolButton>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={undo}
          disabled={tool === 'path' ? !step.path.length : !step.bays.length}
        >
          <Undo2 />
          Undo
        </Button>
      </div>
      <p className="text-muted-foreground px-1 text-xs">{hint}</p>

      <input
        value={step.caption}
        onChange={event => onChange({ caption: event.target.value })}
        maxLength={MAX_STEP_CAPTION_LENGTH}
        placeholder={
          index === 0
            ? 'Enter through the black gate on the left.'
            : 'Turn right after the pillar. Your space has blue lines.'
        }
        aria-label={`Step ${index + 1} instructions`}
        className="input-field"
      />
    </section>
  )
}

function ToolButton({
  on,
  onClick,
  children
}: {
  on: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors [&_svg]:size-4',
        on ? 'bg-primary text-primary-foreground' : 'text-foreground/70'
      )}
    >
      {children}
    </button>
  )
}
