'use client'

import { useRef, useState } from 'react'

/**
 * Drag-and-drop for image uploads. Spread `dropProps` on the area that takes
 * the drop; `dragging` is true while images hover over it, for a highlight.
 * Files that are not images are left out.
 */
export function useFileDrop(onFiles: (files: File[]) => void, enabled = true) {
  const [dragging, setDragging] = useState(false)
  // Entering a child fires leave on the parent; count to know when we truly left.
  const depth = useRef(0)

  const carriesFiles = (event: React.DragEvent) =>
    event.dataTransfer.types.includes('Files')

  const dropProps = {
    onDragEnter: (event: React.DragEvent) => {
      if (!enabled || !carriesFiles(event)) return
      event.preventDefault()
      depth.current += 1
      setDragging(true)
    },
    onDragOver: (event: React.DragEvent) => {
      if (!enabled || !carriesFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    },
    onDragLeave: (event: React.DragEvent) => {
      if (!enabled || !carriesFiles(event)) return
      depth.current = Math.max(0, depth.current - 1)
      if (!depth.current) setDragging(false)
    },
    onDrop: (event: React.DragEvent) => {
      if (!enabled || !carriesFiles(event)) return
      event.preventDefault()
      depth.current = 0
      setDragging(false)
      const images = [...event.dataTransfer.files].filter(file =>
        file.type.startsWith('image/')
      )
      if (images.length) onFiles(images)
    }
  }

  return { dragging, dropProps }
}
