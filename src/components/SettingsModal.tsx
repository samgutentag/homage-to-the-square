import { useSettings } from '../SettingsContext'
import { CitySearch } from './CitySearch'
import { Modal } from './Modal'
import { Segmented, type Option } from './Segmented'
import type { ResolvedPlace, ScalingMode } from '../engine/types'

const SCALING_OPTIONS: Option<ScalingMode>[] = [
  { label: 'Daily', value: 'daily' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Annual', value: 'annual' },
]

interface SettingsModalProps {
  onClose: () => void
  onLearnMode: () => void
  onSelectPlace: (place: ResolvedPlace) => void
}

export const SettingsModal = ({ onClose, onLearnMode, onSelectPlace }: SettingsModalProps) => {
  const { fahrenheit, imperial, lightBg, scalingMode, setFahrenheit, setImperial, setLightBg, setScalingMode } = useSettings()

  return (
    <Modal label="Settings" header={<h2 className="text-sm font-medium tracking-wide text-white/90">Settings</h2>} onClose={onClose}>
      <div className="mb-4">
        <span className="mb-1.5 block text-sm text-white/60">Location</span>
        <CitySearch onSelect={onSelectPlace} />
      </div>
      <div className="flex flex-col gap-3">
        <Segmented
          label="Temp"
          options={[{ label: '°F', value: true }, { label: '°C', value: false }]}
          value={fahrenheit}
          onChange={setFahrenheit}
        />
        <Segmented
          label="Units"
          options={[{ label: 'Imperial', value: true }, { label: 'Metric', value: false }]}
          value={imperial}
          onChange={setImperial}
        />
        <Segmented
          label="Backdrop"
          options={[{ label: 'Dark', value: false }, { label: 'Light', value: true }]}
          value={lightBg}
          onChange={setLightBg}
        />
        <Segmented
          label="Color by"
          options={SCALING_OPTIONS}
          value={scalingMode}
          onChange={setScalingMode}
        />
      </div>
      <p className="mt-4 text-[11px] leading-snug text-white/40">
        “Color by” stretches the temperature→hue scale across the day’s, month’s, or year’s
        local range. Wider color in mild climates.
      </p>
      <div className="mt-4 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={onLearnMode}
          className="flex w-full items-center justify-between text-xs text-white/70 hover:text-white"
        >
          <span>Learn mode</span>
          <span className="text-white/40">how the painting reads the weather →</span>
        </button>
      </div>
    </Modal>
  )
}
