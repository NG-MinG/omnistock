import { Composition, Still, staticFile } from 'remotion'
import { Channels, Day, NIGHT, Night, Share } from './films'
import type { Pins } from './pin'
import { LOOP } from './sales'

/** Vị trí màn hình và tờ bill do Blender ghi cạnh ảnh (`blender/shoot.py`). */
const withPins = (name: string) => async () => ({
  props: { name, pins: (await (await fetch(staticFile(`${name}.json`))).json()) as Pins },
})
const none = { name: '', pins: {} as Pins }
const wide = { width: 2000, height: 1200, fps: 30, defaultProps: none, calculateMetadata: withPins('counter') }
const tall = { width: 1080, height: 1680, fps: 30, defaultProps: none, calculateMetadata: withPins('counter-tall') }

export const Root = () => (
  <>
    <Composition id="Day" component={Day} durationInFrames={1} {...wide} />
    <Composition id="DayTall" component={Day} durationInFrames={1} {...tall} />
    <Composition id="Night" component={Night} durationInFrames={NIGHT} {...wide} />
    <Composition id="NightTall" component={Night} durationInFrames={NIGHT} {...tall} />
    <Composition
      id="Channels"
      component={Channels}
      durationInFrames={LOOP}
      fps={30}
      width={1800}
      height={1350}
      defaultProps={none}
      calculateMetadata={withPins('channels')}
    />
    <Still id="Share" component={Share} width={1200} height={630} defaultProps={none} calculateMetadata={withPins('counter')} />
  </>
)
