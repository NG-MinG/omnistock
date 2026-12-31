import '@fontsource-variable/plus-jakarta-sans'
import React from 'react'
import { Composition } from 'remotion'
import { TrainingVideo } from './TrainingVideo'
import timelineData from './timeline.json'
import type { TimelineManifest } from './types'

const manifest = timelineData as TimelineManifest

export const TrainingRoot: React.FC = () => (
  <Composition
    id="RestaurantBuffetGuide"
    component={TrainingVideo}
    width={manifest.width}
    height={manifest.height}
    fps={manifest.fps}
    durationInFrames={Math.max(1, manifest.totalFrames)}
    defaultProps={{ manifest }}
  />
)
