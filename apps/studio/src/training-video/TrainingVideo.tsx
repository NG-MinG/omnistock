import React from 'react'
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'
import {
  AmbientBackdrop,
  CaptionBar,
  DesktopWindow,
  InfoColumn,
  PhoneFrame,
  PillarFlow,
  TopHeader,
} from './components'
import { SCENE_VISUALS } from './scenes-config'
import { COLORS, FONT_FAMILY, MOTION, SHADOWS } from './theme'
import type { SceneVisual, TimelineManifest, TimelineScene } from './types'

const IntroStage: React.FC<{ visual: SceneVisual }> = ({ visual }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const logoSpring = spring({ frame, fps, config: { damping: 20, stiffness: 150 } })

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '84px 80px 120px',
        fontFamily: FONT_FAMILY,
      }}
    >
      {/* Brand mark */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          padding: '10px 22px 10px 12px',
          borderRadius: 999,
          background: '#ffffff',
          border: `1px solid ${COLORS.line}`,
          boxShadow: SHADOWS.card,
          scale: interpolate(logoSpring, [0, 1], [0.9, 1]),
          opacity: interpolate(logoSpring, [0, 1], [0, 1]),
          marginBottom: 26,
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            overflow: 'hidden',
            background: COLORS.primaryLogo,
          }}
        >
          <Img src={staticFile('logo.svg')} style={{ width: 44, height: 44 }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 18, fontWeight: 700, color: COLORS.ink, lineHeight: 1.1 }}>
            Omnistock
          </span>
          <span style={{ fontSize: 13, color: COLORS.textSubtle, fontWeight: 500 }}>
            Video đào tạo vận hành đầy đủ
          </span>
        </div>
      </div>

      <h1
        style={{
          margin: 0,
          fontSize: 64,
          lineHeight: 1.12,
          fontWeight: 800,
          color: COLORS.ink,
          letterSpacing: '-0.03em',
          textAlign: 'center',
          maxWidth: 1200,
          opacity: interpolate(frame, [4, 18], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: MOTION.enterEase,
          }),
          translate: `0px ${interpolate(frame, [4, 18], [22, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: MOTION.enterEase,
          })}px`,
        }}
      >
        Hướng dẫn nghiệp vụ{' '}
        <span style={{ color: COLORS.primaryLogo }}>Nhà hàng &amp; Buffet</span>
      </h1>

      <p
        style={{
          margin: '20px 0 0',
          fontSize: 24,
          color: COLORS.textMuted,
          fontWeight: 400,
          textAlign: 'center',
          maxWidth: 880,
          opacity: interpolate(frame, [9, 22], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: MOTION.enterEase,
          }),
        }}
      >
        {visual.summary}
      </p>

      <PillarFlow />
    </AbsoluteFill>
  )
}

const OutroStage: React.FC<{ visual: SceneVisual }> = ({ visual }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: MOTION.springConfig })

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '84px 90px 124px',
        fontFamily: FONT_FAMILY,
      }}
    >
      <div
        style={{
          width: 72,
          height: 72,
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: SHADOWS.window,
          marginBottom: 22,
          scale: interpolate(s, [0, 1], [0.85, 1]),
          opacity: interpolate(s, [0, 1], [0, 1]),
        }}
      >
        <Img src={staticFile('logo.svg')} style={{ width: 72, height: 72 }} />
      </div>

      <h1
        style={{
          margin: 0,
          fontSize: 54,
          lineHeight: 1.15,
          fontWeight: 800,
          color: COLORS.ink,
          letterSpacing: '-0.025em',
          textAlign: 'center',
          opacity: interpolate(frame, [4, 16], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: MOTION.enterEase,
          }),
        }}
      >
        {visual.title}
      </h1>

      <p
        style={{
          margin: '14px 0 0',
          fontSize: 22,
          color: COLORS.textMuted,
          textAlign: 'center',
        }}
      >
        {visual.summary}
      </p>

      <PillarFlow compact />

      {/* Truthful note on in-development items (matches docs/huong-dan/README.md) */}
      <div
        style={{
          marginTop: 32,
          padding: '16px 26px',
          borderRadius: 16,
          background: 'rgba(255,255,255,0.88)',
          border: `1px solid ${COLORS.line}`,
          boxShadow: SHADOWS.card,
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          opacity: interpolate(frame, [20, 34], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }),
        }}
      >
        <span
          style={{
            padding: '5px 12px',
            borderRadius: 999,
            background: COLORS.warnBg,
            color: COLORS.warn,
            fontSize: 13,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          Lộ trình đang phát triển
        </span>
        <span style={{ fontSize: 16, color: COLORS.textMuted, fontWeight: 500 }}>
          {visual.points.join('  ·  ')}
        </span>
      </div>
    </AbsoluteFill>
  )
}

const SceneContent: React.FC<{
  scene: TimelineScene
  visual: SceneVisual
  totalFrame: number
  progress: number
}> = ({ scene, visual, totalFrame, progress }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const dur = scene.durationInFrames

  // Smooth scene entrance & exit
  const enterOp = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: MOTION.enterEase,
  })
  const exitOp = interpolate(frame, [Math.max(12, dur - 10), dur], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: MOTION.exitEase,
  })
  const sceneOpacity = Math.min(enterOp, exitOp)

  // Subtle living camera scale (never flat/frozen frame)
  const gentleDriftScale = interpolate(frame, [0, dur], [0.992, 1.015], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: MOTION.softEase,
  })

  // Compute active sub-image index for seq-desk scenes
  const seqCount = visual.layout.kind === 'seq-desk' ? visual.layout.images.length : 1
  const segLen = dur / seqCount
  const activeSeqIdx = Math.min(seqCount - 1, Math.floor(frame / segLen))

  const mediaSpring = spring({
    frame: Math.max(0, frame - 5),
    fps,
    config: MOTION.springConfig,
  })

  return (
    <AbsoluteFill>
      <AmbientBackdrop role={visual.role} totalFrame={totalFrame} />

      <TopHeader
        act={visual.act}
        actLabel={visual.actLabel}
        role={visual.role}
        progress={progress}
      />

      <AbsoluteFill style={{ opacity: sceneOpacity }}>
        {visual.layout.kind === 'intro' ? (
          <IntroStage visual={visual} />
        ) : visual.layout.kind === 'outro' ? (
          <OutroStage visual={visual} />
        ) : (
          <div
            style={{
              position: 'absolute',
              inset: '94px 60px 104px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 36,
            }}
          >
            <InfoColumn
              role={visual.role}
              roleLabel={visual.roleLabel}
              title={visual.title}
              summary={visual.summary}
              points={visual.points}
              rule={visual.rule}
              stepLabels={visual.layout.kind === 'seq-desk' ? visual.layout.labels : undefined}
              activeStepIndex={activeSeqIdx}
              width={visual.layout.kind === 'triple-phone' ? 430 : 480}
            />

            {/* Right Hero Media Stage */}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}
            >
              {visual.layout.kind === 'single-desk' ? (
                <DesktopWindow
                  src={visual.layout.image}
                  label={visual.layout.caption}
                  width={1220}
                  height={824}
                  opacity={interpolate(mediaSpring, [0, 1], [0, 1])}
                  offsetY={interpolate(mediaSpring, [0, 1], [28, 0])}
                  scaleVal={interpolate(mediaSpring, [0, 1], [0.96, 1]) * gentleDriftScale}
                />
              ) : null}

              {visual.layout.kind === 'seq-desk' ? (
                <div style={{ position: 'relative', width: 1220, height: 824 }}>
                  {visual.layout.images.map((img, i) => {
                    const segStart = i * segLen
                    const segEnd = (i + 1) * segLen
                    const fadeIn =
                      i === 0
                        ? 1
                        : interpolate(frame, [segStart - 8, segStart + 10], [0, 1], {
                            extrapolateLeft: 'clamp',
                            extrapolateRight: 'clamp',
                            easing: MOTION.enterEase,
                          })
                    const fadeOut =
                      i === seqCount - 1
                        ? 1
                        : interpolate(frame, [segEnd - 8, segEnd + 8], [1, 0], {
                            extrapolateLeft: 'clamp',
                            extrapolateRight: 'clamp',
                            easing: MOTION.exitEase,
                          })
                    const imgOp = Math.min(fadeIn, fadeOut) * interpolate(mediaSpring, [0, 1], [0, 1])
                    if (imgOp <= 0.01) return null

                    const slideX =
                      i === 0
                        ? 0
                        : interpolate(frame, [segStart - 8, segStart + 12], [28, 0], {
                            extrapolateLeft: 'clamp',
                            extrapolateRight: 'clamp',
                            easing: MOTION.enterEase,
                          })

                    return (
                      <div key={img} style={{ position: 'absolute', inset: 0 }}>
                        <DesktopWindow
                          src={img}
                          label={visual.layout.kind === 'seq-desk' ? visual.layout.labels[i] : ''}
                          width={1220}
                          height={824}
                          opacity={imgOp}
                          panX={slideX}
                          offsetY={interpolate(mediaSpring, [0, 1], [24, 0])}
                          scaleVal={gentleDriftScale}
                        />
                      </div>
                    )
                  })}
                </div>
              ) : null}

              {visual.layout.kind === 'single-phone' ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 28,
                    height: '100%',
                  }}
                >
                  <PhoneFrame
                    src={visual.layout.image}
                    label={visual.layout.badge}
                    height={760}
                    opacity={interpolate(mediaSpring, [0, 1], [0, 1])}
                    offsetY={interpolate(mediaSpring, [0, 1], [32, 0])}
                    scaleVal={interpolate(mediaSpring, [0, 1], [0.95, 1]) * gentleDriftScale}
                  />
                </div>
              ) : null}

              {visual.layout.kind === 'dual-phone' ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 56,
                  }}
                >
                  {visual.layout.images.map((img, i) => {
                    const s = spring({
                      frame: Math.max(0, frame - (6 + i * 7)),
                      fps,
                      config: MOTION.springConfig,
                    })
                    return (
                      <PhoneFrame
                        key={img}
                        src={img}
                        label={visual.layout.kind === 'dual-phone' ? visual.layout.labels[i] : ''}
                        height={740}
                        opacity={interpolate(s, [0, 1], [0, 1])}
                        offsetY={interpolate(s, [0, 1], [36, 0])}
                        scaleVal={interpolate(s, [0, 1], [0.94, 1])}
                      />
                    )
                  })}
                </div>
              ) : null}

              {visual.layout.kind === 'triple-phone' ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 32,
                  }}
                >
                  {visual.layout.images.map((img, i) => {
                    const s = spring({
                      frame: Math.max(0, frame - (6 + i * 7)),
                      fps,
                      config: MOTION.springConfig,
                    })
                    const highlightBoost = Math.min(2, Math.floor((frame / dur) * 3)) === i ? 1.03 : 0.98
                    return (
                      <PhoneFrame
                        key={img}
                        src={img}
                        label={visual.layout.kind === 'triple-phone' ? visual.layout.labels[i] : ''}
                        height={670}
                        opacity={interpolate(s, [0, 1], [0, 1])}
                        offsetY={interpolate(s, [0, 1], [34, i === 1 ? -10 : 8])}
                        scaleVal={interpolate(s, [0, 1], [0.93, 1]) * highlightBoost}
                      />
                    )
                  })}
                </div>
              ) : null}

              {visual.layout.kind === 'desk-phone' ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 24,
                    width: 1260,
                    height: 800,
                  }}
                >
                  <DesktopWindow
                    src={visual.layout.desk}
                    label={visual.layout.deskLabel}
                    width={896}
                    height={616}
                    opacity={interpolate(mediaSpring, [0, 1], [0, 1])}
                    offsetY={interpolate(mediaSpring, [0, 1], [24, 0])}
                  />
                  <PhoneFrame
                    src={visual.layout.phone}
                    label={visual.layout.phoneLabel}
                    height={690}
                    opacity={interpolate(
                      spring({
                        frame: Math.max(0, frame - 12),
                        fps,
                        config: MOTION.springConfig,
                      }),
                      [0, 1],
                      [0, 1],
                    )}
                    offsetY={interpolate(
                      spring({
                        frame: Math.max(0, frame - 12),
                        fps,
                        config: MOTION.springConfig,
                      }),
                      [0, 1],
                      [40, 0],
                    )}
                  />
                </div>
              ) : null}
            </div>
          </div>
        )}
      </AbsoluteFill>

      {/* Burned synced Vietnamese captions */}
      <CaptionBar cues={scene.cues} sceneFrame={frame} />
    </AbsoluteFill>
  )
}

export type TrainingVideoProps = {
  manifest: TimelineManifest
}

export const TrainingVideo: React.FC<TrainingVideoProps> = ({ manifest }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const progress = manifest.totalFrames > 0 ? frame / manifest.totalFrames : 0

  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: FONT_FAMILY }}>
      {manifest.scenes.map((scene) => {
        const visual = SCENE_VISUALS[scene.id]
        if (!visual) return null
        const audioLeadFrames = Math.round((scene.audioLeadMs / 1000) * fps)

        return (
          <Sequence
            key={scene.id}
            from={scene.startFrame}
            durationInFrames={scene.durationInFrames}
            name={visual.title}
          >
            {/* Subtle act-opening chime */}
            {visual.chime ? <Audio src={staticFile('sfx/chime.mp3')} volume={0.65} /> : null}

            {/* Synced Vietnamese neural voiceover */}
            <Sequence from={audioLeadFrames} name={`VO: ${scene.id}`}>
              <Audio src={staticFile(scene.audioFile)} volume={1} />
            </Sequence>

            <SceneContent
              scene={scene}
              visual={visual}
              totalFrame={frame}
              progress={progress}
            />
          </Sequence>
        )
      })}
    </AbsoluteFill>
  )
}
