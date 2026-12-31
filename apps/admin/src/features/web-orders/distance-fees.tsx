import { MapPin, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { type Place, postDistanceCheck, postStorePlace } from '@/api/generated/api'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import { UnitInput } from '@/components/unit-input'
import { errorText } from '@/lib/form'
import { formatKm, formatVnd } from '@/lib/format'
import { PlaceInput } from './place-input'
import { FURTHEST_KM, feeAt, feesOf, MOST_TIERS, newTier, type TierForm, wrongTiers } from './tiers'

type Props = {
  storeId: string
  provider: string | null | undefined
  place: Place | null
  tiers: TierForm[]
  onPlace: (place: Place | null) => void
  onTiers: (tiers: TierForm[]) => void
  wrong: { place?: string | undefined; tiers?: string | undefined }
}

/** Vị trí cửa hàng và các bậc "tới N km: phí X". */
export function DistanceFees(props: Props) {
  const { storeId, provider, place, tiers, onPlace, onTiers, wrong } = props
  const setTier = (id: string, part: Partial<TierForm>) =>
    onTiers(tiers.map((t) => (t.id === id ? { ...t, ...part } : t)))
  return (
    <>
      <StorePlace
        storeId={storeId}
        provider={provider}
        place={place}
        onPlace={onPlace}
        wrong={wrong.place}
      />
      <div className="grid gap-2">
        <p className="text-sm">Phí theo quãng đường</p>
        <ul className="grid gap-3">
          {tiers.map((t, i) => (
            <li
              key={t.id}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2"
            >
              <UnitInput
                aria-label={`Bậc ${i + 1}, tới bao nhiêu km`}
                unit="km"
                width="w-full"
                min={1}
                max={FURTHEST_KM}
                placeholder="3"
                value={t.km}
                aria-invalid={!!wrong.tiers && !t.km}
                onChange={(e) => setTier(t.id, { km: e.target.value.replace(/\D/g, '') })}
              />
              <MoneyInput
                aria-label={`Bậc ${i + 1}, phí giao`}
                placeholder="15.000"
                value={t.fee}
                aria-invalid={!!wrong.tiers && t.fee === null}
                onChange={(fee) => setTier(t.id, { fee })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Bỏ bậc ${i + 1}`}
                onClick={() => onTiers(tiers.filter((other) => other.id !== t.id))}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
        {wrong.tiers ? (
          <p role="alert" className="text-destructive text-sm">
            {wrong.tiers}
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">Xa hơn bậc cuối thì không giao.</p>
        )}
        {tiers.length < MOST_TIERS && (
          <Button
            type="button"
            variant="secondary"
            className="justify-self-start"
            onClick={() => onTiers([...tiers, newTier()])}
          >
            <Plus aria-hidden />
            Thêm bậc
          </Button>
        )}
      </div>
      {place && !wrongTiers(tiers) && <TryAddress storeId={storeId} place={place} tiers={tiers} />}
    </>
  )
}

function StorePlace(props: {
  storeId: string
  provider: string | null | undefined
  place: Place | null
  onPlace: (place: Place | null) => void
  wrong: string | undefined
}) {
  const { storeId, provider, place, onPlace, wrong } = props
  const [text, setText] = useState('')
  const [problem, setProblem] = useState<string>()
  if (place) {
    return (
      <div className="grid gap-2">
        <p className="text-sm">Vị trí cửa hàng</p>
        <div className="flex items-center gap-2">
          <MapPin aria-hidden className="size-5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 break-words">{place.label}</span>
          <Button type="button" variant="secondary" onClick={() => onPlace(null)}>
            Đổi vị trí
          </Button>
        </div>
      </div>
    )
  }
  return (
    <LabeledField
      label="Vị trí cửa hàng"
      required
      error={problem ?? wrong}
      hint={provider ? `Tìm trên bản đồ ${provider}.` : 'Máy chủ chưa nối bản đồ.'}
    >
      {(c) => (
        <PlaceInput
          {...c}
          storeId={storeId}
          placeholder="12 Lê Lợi, phường Sài Gòn, Thành phố Hồ Chí Minh"
          value={text}
          onChange={(next) => {
            setText(next)
            setProblem(undefined)
          }}
          onPick={async (found) => {
            setText(found.label)
            try {
              onPlace(await postStorePlace(storeId, { placeId: found.id }))
            } catch (error) {
              setProblem(errorText(error))
            }
          }}
        />
      )}
    </LabeledField>
  )
}

/** Thử một địa chỉ với đúng những gì đang nhập, trước khi lưu. */
function TryAddress({
  storeId,
  place,
  tiers,
}: {
  storeId: string
  place: Place
  tiers: TierForm[]
}) {
  const [text, setText] = useState('')
  const [metres, setMetres] = useState<number>()
  const [problem, setProblem] = useState<string>()
  const fee = metres === undefined ? undefined : feeAt(feesOf(tiers), metres)
  return (
    <div className="grid gap-2">
      <LabeledField label="Thử một địa chỉ" error={problem}>
        {(c) => (
          <PlaceInput
            {...c}
            storeId={storeId}
            region={place.region}
            placeholder="227 Nguyễn Văn Cừ"
            value={text}
            onChange={(next) => {
              setText(next)
              setMetres(undefined)
              setProblem(undefined)
            }}
            onPick={async (found) => {
              setText(found.label)
              setMetres(undefined)
              setProblem(undefined)
              try {
                setMetres(
                  (await postDistanceCheck(storeId, { from: place, placeId: found.id })).metres,
                )
              } catch (error) {
                setProblem(errorText(error))
              }
            }}
          />
        )}
      </LabeledField>
      <p role="status" className="font-medium tabular-nums empty:hidden">
        {metres !== undefined &&
          `${formatKm(metres)}, ${fee === undefined ? 'không giao' : fee === 0 ? 'miễn phí' : `phí ${formatVnd(fee)}`}`}
      </p>
    </div>
  )
}
