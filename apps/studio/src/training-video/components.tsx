import React from 'react'
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'
import { COLORS, FONT_FAMILY, MOTION, ROLE_META, SHADOWS } from './theme'
import type { RoleKey, SubtitleCue } from './types'

/**
 * Layer 3 (Ambient): Subtle light indigo-tinted backdrop with slow frame-driven drift.
 * Follows explainer-video rule: brand-native light ground, NO dark-navy neon template.
 */
export const AmbientBackdrop: React.FC<{ role: RoleKey; totalFrame: number }> = ({
  role,
  totalFrame,
}) => {
  const accent = ROLE_META[role].color
  const driftX = Math.sin(totalFrame / 140) * 32
  const driftY = Math.cos(totalFrame / 180) * 20

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(145deg, #f7f8fd 0%, ${COLORS.bg} 55%, ${COLORS.bgDeep} 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Subtle top-right ambient tint orb */}
      <div
        style={{
          position: 'absolute',
          top: -220,
          right: -180,
          width: 780,
          height: 780,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accent}18 0%, ${accent}08 42%, transparent 72%)`,
          translate: `${driftX}px ${driftY}px`,
        }}
      />
      {/* Subtle bottom-left balancing orb */}
      <div
        style={{
          position: 'absolute',
          bottom: -260,
          left: -200,
          width: 700,
          height: 700,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${COLORS.primary}12 0%, transparent 68%)`,
          translate: `${-driftX * 0.7}px ${-driftY * 0.6}px`,
        }}
      />
      {/* Ultra-subtle dot grid for craft & spatial depth */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `radial-gradient(${COLORS.ink}10 1.1px, transparent 1.1px)`,
          backgroundSize: '32px 32px',
          opacity: 0.55,
        }}
      />
    </AbsoluteFill>
  )
}

/**
 * Top slim brand + act progress bar — minimal, refined, never heavy chrome.
 */
export const TopHeader: React.FC<{
  act: number
  actLabel: string
  role: RoleKey
  progress: number
}> = ({ act, actLabel, role, progress }) => {
  const roleMeta = ROLE_META[role]
  const acts = [
    { id: 1, label: 'Quản trị' },
    { id: 2, label: 'Nhân viên & Bếp' },
    { id: 3, label: 'Khách hàng' },
    { id: 4, label: 'Thu tiền & Kiểm soát' },
  ]

  return (
    <div
      style={{
        position: 'absolute',
        top: 28,
        left: 60,
        right: 60,
        height: 44,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontFamily: FONT_FAMILY,
        zIndex: 20,
      }}
    >
      {/* Left: Brand lockup */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            overflow: 'hidden',
            background: COLORS.primaryLogo,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: SHADOWS.pill,
          }}
        >
          <Img src={staticFile('logo.svg')} style={{ width: 34, height: 34 }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 19, fontWeight: 700, color: COLORS.ink, letterSpacing: '-0.02em' }}>
            Omnistock
          </span>
          <span style={{ fontSize: 13, fontWeight: 500, color: COLORS.textSubtle }}>
            Nhà hàng &amp; Buffet
          </span>
        </div>
      </div>

      {/* Center: Compact 4-act journey pills */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '5px 7px',
          background: 'rgba(255,255,255,0.82)',
          border: `1px solid ${COLORS.line}`,
          borderRadius: 999,
          boxShadow: '0 4px 16px -8px rgba(2,5,88,0.08)',
        }}
      >
        {acts.map((item) => {
          const active = act === item.id
          const done = act > item.id
          return (
            <div
              key={item.id}
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                fontSize: 13,
                fontWeight: active ? 600 : 500,
                background: active ? COLORS.primary : done ? COLORS.primarySoft : 'transparent',
                color: active ? '#fff' : done ? COLORS.primaryLogo : COLORS.textSubtle,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: active ? '#fff' : done ? COLORS.primaryLogo : '#c8cde0',
                }}
              />
              {item.label}
            </div>
          )
        })}
      </div>

      {/* Right: Current role chip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '7px 14px',
          borderRadius: 999,
          background: roleMeta.soft,
          border: `1px solid ${roleMeta.border}`,
          color: roleMeta.color,
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: roleMeta.color,
          }}
        />
        {act === 0 ? actLabel : roleMeta.label}
      </div>

      {/* Hairline overall progress right at top edge of frame */}
      <div
        style={{
          position: 'absolute',
          top: -28,
          left: -60,
          right: -60,
          height: 4,
          background: 'rgba(50,61,209,0.08)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.min(100, Math.max(0, progress * 100))}%`,
            background: `linear-gradient(90deg, ${COLORS.primaryLogo}, ${COLORS.primary})`,
            borderRadius: '0 2px 2px 0',
          }}
        />
      </div>
    </div>
  )
}

/**
 * Clean macOS-style browser/app window wrapping real 1770x1140 Omnistock screenshots.
 * Never crops red numbered annotations inside the screenshot!
 */
export const DesktopWindow: React.FC<{
  src: string
  label?: string
  width: number
  height: number
  opacity?: number
  offsetY?: number
  scaleVal?: number
  panX?: number
  panY?: number
}> = ({
  src,
  label,
  width,
  height,
  opacity = 1,
  offsetY = 0,
  scaleVal = 1,
  panX = 0,
  panY = 0,
}) => {
  const barH = 38
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 18,
        overflow: 'hidden',
        background: COLORS.surface,
        border: `1px solid rgba(2, 5, 88, 0.10)`,
        boxShadow: SHADOWS.window,
        opacity,
        translate: `${panX}px ${offsetY + panY}px`,
        scale: scaleVal,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Window chrome */}
      <div
        style={{
          height: barH,
          flexShrink: 0,
          background: '#f5f6fc',
          borderBottom: `1px solid ${COLORS.line}`,
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', gap: 7 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#e5e7f2' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#e5e7f2' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#e5e7f2' }} />
        </div>
        <div
          style={{
            marginLeft: 8,
            padding: '3px 12px',
            borderRadius: 8,
            background: '#ffffff',
            border: `1px solid ${COLORS.line}`,
            fontFamily: FONT_FAMILY,
            fontSize: 12,
            fontWeight: 500,
            color: COLORS.textMuted,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: COLORS.primary,
            }}
          />
          {label ?? 'Omnistock · Giao diện quản trị'}
        </div>
      </div>

      {/* Screenshot viewport */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          position: 'relative',
          background: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Img
          src={staticFile(src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            background: '#ffffff',
          }}
        />
      </div>
    </div>
  )
}

/**
 * Sleek rounded phone bezel for real 585x1170 mobile screenshots (1:2 ratio).
 */
export const PhoneFrame: React.FC<{
  src: string
  label?: string
  height: number
  opacity?: number
  offsetY?: number
  scaleVal?: number
  accentColor?: string
}> = ({
  src,
  label,
  height,
  opacity = 1,
  offsetY = 0,
  scaleVal = 1,
  accentColor = COLORS.primary,
}) => {
  const pad = 11
  const innerH = height - pad * 2
  const innerW = Math.round(innerH * 0.5)
  const width = innerW + pad * 2

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
        opacity,
        translate: `0px ${offsetY}px`,
        scale: scaleVal,
      }}
    >
      <div
        style={{
          width,
          height,
          borderRadius: 42,
          padding: pad,
          background: '#0e1133',
          boxShadow: SHADOWS.phone,
          border: '2px solid #2b316b',
          position: 'relative',
        }}
      >
        {/* Subtle top bezel speaker slit (does not overlap app header) */}
        <div
          style={{
            position: 'absolute',
            top: 4,
            left: '50%',
            translate: '-50% 0px',
            width: 50,
            height: 4,
            borderRadius: 999,
            background: '#2b316b',
            zIndex: 5,
          }}
        />
        <div
          style={{
            width: innerW,
            height: innerH,
            borderRadius: 31,
            overflow: 'hidden',
            background: '#ffffff',
          }}
        >
          <Img
            src={staticFile(src)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'top center',
            }}
          />
        </div>
      </div>

      {label ? (
        <div
          style={{
            fontFamily: FONT_FAMILY,
            fontSize: 15,
            fontWeight: 600,
            color: COLORS.ink,
            padding: '6px 14px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.9)',
            border: `1px solid ${accentColor}30`,
            boxShadow: SHADOWS.card,
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  )
}

/**
 * Left editorial panel — crisp Vietnamese typography + staggered points (1/3 rule).
 */
export const InfoColumn: React.FC<{
  role: RoleKey
  roleLabel: string
  title: string
  summary: string
  points: string[]
  rule?: string
  stepLabels?: string[]
  activeStepIndex?: number
  width?: number
}> = ({
  role,
  roleLabel,
  title,
  summary,
  points,
  rule,
  stepLabels,
  activeStepIndex = 0,
  width = 480,
}) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const meta = ROLE_META[role]

  const titleOp = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: MOTION.enterEase,
  })
  const titleY = interpolate(frame, [0, 16], [18, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: MOTION.enterEase,
  })

  return (
    <div
      style={{
        width,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        fontFamily: FONT_FAMILY,
        paddingRight: 20,
      }}
    >
      {/* Role tag */}
      <div
        style={{
          alignSelf: 'flex-start',
          padding: '6px 14px',
          borderRadius: 999,
          background: meta.soft,
          border: `1px solid ${meta.border}`,
          color: meta.color,
          fontSize: 13,
          fontWeight: 700,
          marginBottom: 16,
          opacity: titleOp,
          translate: `0px ${titleY * 0.6}px`,
        }}
      >
        {roleLabel}
      </div>

      {/* Headline */}
      <h1
        style={{
          margin: 0,
          fontSize: 44,
          lineHeight: 1.15,
          fontWeight: 700,
          color: COLORS.ink,
          letterSpacing: '-0.025em',
          opacity: titleOp,
          translate: `0px ${titleY}px`,
        }}
      >
        {title}
      </h1>

      {/* Tight summary */}
      <p
        style={{
          margin: '16px 0 26px',
          fontSize: 20,
          lineHeight: 1.48,
          fontWeight: 400,
          color: COLORS.textMuted,
          opacity: interpolate(frame, [4, 18], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: MOTION.enterEase,
          }),
          translate: `0px ${interpolate(frame, [4, 18], [12, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: MOTION.enterEase,
          })}px`,
        }}
      >
        {summary}
      </p>

      {/* Staggered key points (each delayed by 5 frames ~167ms, total <500ms) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
        {points.map((pt, idx) => {
          const delay = 10 + idx * MOTION.staggerFrames
          const s = spring({
            frame: Math.max(0, frame - delay),
            fps,
            config: MOTION.springConfig,
          })
          return (
            <div
              key={pt}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '13px 16px',
                background: 'rgba(255,255,255,0.92)',
                borderRadius: 14,
                border: `1px solid ${COLORS.line}`,
                boxShadow: SHADOWS.card,
                opacity: interpolate(s, [0, 1], [0, 1]),
                translate: `${interpolate(s, [0, 1], [-16, 0])}px 0px`,
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 9,
                  background: meta.soft,
                  color: meta.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 14,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {idx + 1}
              </div>
              <span
                style={{
                  fontSize: 18,
                  lineHeight: 1.35,
                  fontWeight: 500,
                  color: COLORS.text,
                }}
              >
                {pt}
              </span>
            </div>
          )
        })}
      </div>

      {/* Screen switcher pills for multi-image desktop sequences */}
      {stepLabels && stepLabels.length > 1 ? (
        <div
          style={{
            marginTop: 22,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            opacity: interpolate(frame, [22, 36], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          {stepLabels.map((lbl, i) => {
            const active = i === activeStepIndex
            return (
              <div
                key={lbl}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: active ? 600 : 500,
                  background: active ? meta.color : 'rgba(255,255,255,0.7)',
                  color: active ? '#fff' : COLORS.textMuted,
                  border: `1px solid ${active ? meta.color : COLORS.line}`,
                }}
              >
                {lbl}
              </div>
            )
          })}
        </div>
      ) : null}

      {/* Important operational rule pill */}
      {rule ? (
        <div
          style={{
            marginTop: 18,
            alignSelf: 'flex-start',
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            padding: '9px 15px',
            borderRadius: 12,
            background: COLORS.warnBg,
            border: `1px solid ${COLORS.warnBorder}`,
            color: COLORS.warn,
            fontSize: 14,
            fontWeight: 600,
            opacity: interpolate(frame, [24, 38], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: MOTION.enterEase,
            }),
          }}
        >
          <span
            style={{
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: COLORS.warn,
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12,
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            !
          </span>
          {rule}
        </div>
      ) : null}
    </div>
  )
}

/**
 * Synced Vietnamese Captions bar — driven directly by scene-relative ms timestamps
 * from `timeline.json` (remotion-captions + explainer-video zero-drift rule).
 */
export const CaptionBar: React.FC<{ cues: SubtitleCue[]; sceneFrame: number }> = ({
  cues,
  sceneFrame,
}) => {
  const { fps } = useVideoConfig()
  const nowMs = (sceneFrame / fps) * 1000
  const active = cues.find((c) => nowMs >= c.startMs && nowMs < c.endMs)
  if (!active) return null

  const relMs = nowMs - active.startMs
  const leftMs = active.endMs - nowMs
  const op = Math.min(
    interpolate(relMs, [0, 120], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
    interpolate(leftMs, [0, 90], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
  )

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 28,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        padding: '0 80px',
        zIndex: 30,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          maxWidth: 1180,
          padding: '12px 26px',
          borderRadius: 16,
          background: 'rgba(10, 14, 54, 0.90)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 14px 36px -12px rgba(2, 5, 88, 0.45)',
          color: '#ffffff',
          fontFamily: FONT_FAMILY,
          fontSize: 23,
          lineHeight: 1.38,
          fontWeight: 500,
          textAlign: 'center',
          opacity: op,
          translate: `0px ${interpolate(op, [0, 1], [6, 0])}px`,
        }}
      >
        {active.text}
      </div>
    </div>
  )
}

/**
 * Animated 3-pillar operational flow diagram for the Intro & Outro scenes.
 */
export const PillarFlow: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const pillars = [
    {
      num: '01',
      title: 'Quản trị',
      desc: 'Nhân sự 2FA · Thực đơn · Vé buffet · Mã\u00A0QR',
      color: '#323dd1',
      soft: '#e8eafe',
    },
    {
      num: '02',
      title: 'Nhân viên & Bếp',
      desc: 'Đặt bàn · Mở ca · Bán vé · Bếp 3\u00A0cột · Duyệt\u00A0hủy',
      color: '#0f766e',
      soft: '#e5f5f3',
    },
    {
      num: '03',
      title: 'Khách hàng',
      desc: 'Quét QR · Tự gọi món · Theo dõi giờ · Kiểm\u00A0bill',
      color: '#4f46e5',
      soft: '#ecebfe',
    },
  ]

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 18 : 26,
        marginTop: compact ? 28 : 42,
      }}
    >
      {pillars.map((p, i) => {
        const s = spring({
          frame: Math.max(0, frame - (14 + i * 7)),
          fps,
          config: MOTION.springConfig,
        })
        const arrowOp = interpolate(frame, [20 + i * 8, 30 + i * 8], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        })

        return (
          <React.Fragment key={p.num}>
            <div
              style={{
                width: compact ? 320 : 350,
                padding: compact ? '22px 24px' : '28px 28px',
                borderRadius: 22,
                background: '#ffffff',
                border: `1.5px solid ${p.color}26`,
                boxShadow: SHADOWS.window,
                opacity: interpolate(s, [0, 1], [0, 1]),
                translate: `0px ${interpolate(s, [0, 1], [24, 0])}px`,
                scale: interpolate(s, [0, 1], [0.96, 1]),
                fontFamily: FONT_FAMILY,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 14,
                }}
              >
                <div
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    background: p.soft,
                    color: p.color,
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  Bước {p.num}
                </div>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: p.color,
                  }}
                />
              </div>
              <div style={{ fontSize: compact ? 24 : 28, fontWeight: 700, color: COLORS.ink }}>
                {p.title}
              </div>
              <div
                style={{
                  marginTop: 8,
                  fontSize: 16,
                  lineHeight: 1.45,
                  color: COLORS.textMuted,
                }}
              >
                {p.desc}
              </div>
            </div>

            {i < pillars.length - 1 ? (
              <svg
                width="42"
                height="24"
                viewBox="0 0 42 24"
                style={{
                  opacity: arrowOp,
                  translate: `${interpolate(arrowOp, [0, 1], [-8, 0])}px 0px`,
                  flexShrink: 0,
                }}
              >
                <path
                  d="M2 12H36M28 4L38 12L28 20"
                  fill="none"
                  stroke={COLORS.primary}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
          </React.Fragment>
        )
      })}
    </div>
  )
}
