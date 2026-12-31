import { Composition, registerRoot, staticFile } from 'remotion'
import { ServiceFilm } from './film'
import { FILMS, type Film } from './films'
import { FPS, plan, spoken, type Take, type Voice } from './timeline'

const read = async <T,>(file: string) => (await (await fetch(staticFile(file))).json()) as T

async function load({ id, chapters }: Film) {
  const voice = await read<Voice>('voice.json')
  const takes = Object.fromEntries(
    await Promise.all(
      chapters
        .flatMap((c) => c.scenes)
        .map(async ({ id, layout }): Promise<[string, Take]> => [
          id,
          layout === 'title' ? spoken(voice[id] ?? []) : await read<Take>(`${id}.json`),
        ]),
    ),
  )
  return { props: { id, takes, voice }, durationInFrames: plan(chapters, takes, voice).frames }
}

registerRoot(() => (
  <>
    {FILMS.map((film) => (
      <Composition
        key={film.id}
        id={film.id}
        component={ServiceFilm}
        width={1920}
        height={1080}
        fps={FPS}
        durationInFrames={1}
        defaultProps={{ id: film.id, takes: {} as Record<string, Take>, voice: {} as Voice }}
        calculateMetadata={() => load(film)}
      />
    ))}
  </>
))
