import type { SemanticTone } from '@purestack/ts-style/runtime'
import { clamp } from '@purestack/ts-util'
import {
  type ComponentHead,
  type ComputedRef,
  computed,
  defineComponent,
  html,
  type Ref,
  type RefOrValue,
  ref,
  unref,
} from 'regor'
import { createAutoId } from '../autoId'
import {
  type ComponentVariant,
  resolveComponentClasses,
} from '../componentVariant'

const resolveInputId = createAutoId('form-input')

export type FormInputFieldType =
  | 'color'
  | 'text'
  | 'email'
  | 'password'
  | 'number'
  | 'tel'
  | 'url'
  | 'search'
  | 'date'
  | 'time'
  | 'datetime-local'
  | 'month'
  | 'week'

export class FormInputField {
  readonly id: string
  readonly label?: RefOrValue<string>
  readonly tone?: RefOrValue<SemanticTone>
  readonly variant?: RefOrValue<ComponentVariant>
  declare readonly model: Ref<string | number>
  readonly type?: RefOrValue<FormInputFieldType>
  readonly name?: RefOrValue<string>
  readonly required?: RefOrValue<boolean>
  readonly autocomplete?: RefOrValue<string>
  readonly min?: RefOrValue<number | string>
  readonly max?: RefOrValue<number | string>
  readonly step?: RefOrValue<number | string>
  readonly incrementLabel?: RefOrValue<string>
  readonly decrementLabel?: RefOrValue<string>
  readonly placeholder?: RefOrValue<string>
  readonly disabled?: RefOrValue<boolean>
  readonly icon?: RefOrValue<string>
  readonly iconEnd?: RefOrValue<string>
  classes?: ComputedRef<string>

  constructor(props: FormInputField) {
    Object.assign(this, {
      ...props,
    })
    this.id = resolveInputId(props.id)
    if (!this.model) this.model = ref<string | number>('')
  }

  get isNumberField() {
    return unref(this.type) === 'number'
  }

  increment = () => {
    this.stepBy(1)
  }

  decrement = () => {
    this.stepBy(-1)
  }

  private stepBy(direction: 1 | -1) {
    if (unref(this.disabled)) return
    const min = readNumber(this.min, -Infinity)
    const max = readNumber(this.max, Infinity)
    if (min > max) return

    const current = readNumber(this.model, 0)
    const step = readNumber(this.step, 1)
    const next = addDecimalStep(current, direction * (step > 0 ? step : 1))
    const value = clamp(next, min, max)
    if (Number.isFinite(value)) this.model(value)
  }
}

function readNumber(
  value: RefOrValue<number | string> | undefined,
  fallback: number,
) {
  const raw = unref(value)
  const number = typeof raw === 'string' && raw.trim() ? Number(raw) : raw
  return typeof number === 'number' && Number.isFinite(number)
    ? number
    : fallback
}

// Add in common decimal units so repeated clicks don't accumulate binary rounding errors.
function addDecimalStep(current: number, delta: number) {
  const a = decimalParts(current)
  const b = decimalParts(delta)
  const scale = Math.max(a.scale, b.scale)
  const sum =
    a.digits * 10n ** BigInt(scale - a.scale) +
    b.digits * 10n ** BigInt(scale - b.scale)
  return Number(`${sum}e${-scale}`)
}

function decimalParts(value: number) {
  const [base, exponent = '0'] = String(value).split('e')
  const [whole, fraction = ''] = base.split('.')
  return {
    digits: BigInt(whole + fraction),
    scale: fraction.length - Number(exponent),
  }
}

const formInputFieldTemplate = html`<label class="form-block__field" :for="id">
  <span class="form-block__label" r-if="label">{{ label }}</span>
  <div class="form-block__input-shell" :class="classes">
    <Icon class="form-block__input-icon" :name="icon" r-if="icon"/>
    <input
      :id="id"
      class="form-block__input"
      :class="{ 'form-block__input--number': isNumberField }"
      :type="isNumberField ? 'number' : type || 'text'"
      :name="name"
      :required="required"
      :autocomplete="autocomplete || 'off'"
      :min="min"
      :max="max"
      :step="step"
      :placeholder="placeholder"
      :disabled="disabled"
      r-model="model"
      r-inherit/>
    <div class="form-block__number-controls" r-if="isNumberField">
      <button
        class="form-block__number-btn form-block__number-btn--up tone-fill-button-all"
        type="button"
        :aria-label="incrementLabel || 'Increase value'"
        @click="increment"
        :disabled="disabled"
        tabindex="-1"
      >
        +
      </button>
      <button
        class="form-block__number-btn form-block__number-btn--down tone-fill-button-all"
        type="button"
        :aria-label="decrementLabel || 'Decrease value'"
        @click="decrement"
        :disabled="disabled"
        tabindex="-1"
      >
        -
      </button>
    </div>
    <Icon class="form-block__input-icon" :name="iconEnd" r-if="iconEnd"/>
  </div>
</label>`
export function defineFormInputField() {
  return {
    formInputField: defineComponent<FormInputField>(formInputFieldTemplate, {
      props: [
        'id',
        'label',
        'tone',
        'variant',
        'model',
        'type',
        'name',
        'required',
        'autocomplete',
        'min',
        'max',
        'step',
        'incrementLabel',
        'decrementLabel',
        'placeholder',
        'disabled',
        'icon',
        'iconEnd',
      ],
      context: (head) => resolveFormInputField(head),
    }),
  }
}

function resolveFormInputField(head: ComponentHead<FormInputField>) {
  const field = new FormInputField(head.props)
  field.classes = computed(() =>
    resolveComponentClasses(head.props, {
      defaultVariant: 'surfaceAlt',
    }),
  )
  return field
}
