import { createDom } from '@purestack/ts-minidom'
import { createApp, ref } from 'regor'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '../../test/testContext'
import { defineIconComponents } from '../icon/icon'
import { defineFormInputField } from './formInputField'

function withNumberField(
  template: string,
  bindings: Record<string, unknown>,
  check: (
    input: HTMLInputElement,
    up: HTMLButtonElement,
    down: HTMLButtonElement,
  ) => void,
) {
  const app = createApp(
    { components: defineFormInputField(), ...bindings },
    { selector: '#app', template },
  )
  try {
    const input = document.querySelector('input')
    const [up, down] = document.querySelectorAll('button')
    if (!input || !up || !down) throw new Error('Missing number field controls')
    check(input, up, down)
  } finally {
    app.unbind()
  }
}

describe('FormInputField', () => {
  beforeEach(() =>
    createDom('<!DOCTYPE html><html><body><div id="app"></div></body></html>'),
  )

  it('clamps both step buttons to the limits on the native input', () => {
    const model = ref<number | string>('9')
    withNumberField(
      '<FormInputField type="number" :model="model" min="1" max="10" step="2"/>',
      { model },
      (input, up, down) => {
        expect(input.getAttribute('max')).toBe('10')
        up.click()
        expect(model()).toBe(10)
        up.click()
        expect(input.value).toBe('10')
        model(2)
        down.click()
        expect(model()).toBe(1)
      },
    )
  })

  it('keeps decimal steps exact and tracks reactive bounds and step sizes', () => {
    const model = ref(0.2)
    const max = ref(1)
    const step = ref<number | string>('0.1')
    withNumberField(
      '<FormInputField type="number" :model="model" :max="max" :step="step"/>',
      { model, max, step },
      (input, up, down) => {
        up.click()
        expect(model()).toBe(0.3)
        expect(input.value).toBe('0.3')
        down.click()
        expect(model()).toBe(0.2)
        max(0.25)
        expect(input.getAttribute('max')).toBe('0.25')
        up.click()
        expect(model()).toBe(0.25)
        down.click()
        expect(model()).toBe(0.15)
        step(1e-7)
        down.click()
        expect(model()).toBe(0.1499999)
      },
    )
  })

  it('supports reactive translations for both step buttons', () => {
    const more = ref('')
    const less = ref('')
    withNumberField(
      '<FormInputField type="number" :incrementLabel="more" :decrementLabel="less"/>',
      { more, less },
      (_input, up, down) => {
        expect(up.getAttribute('aria-label')).toBe('Increase value')
        expect(down.getAttribute('aria-label')).toBe('Decrease value')
        more('Wert erhöhen')
        less('Wert verringern')
        expect(up.getAttribute('aria-label')).toBe('Wert erhöhen')
        expect(down.getAttribute('aria-label')).toBe('Wert verringern')
      },
    )
  })

  it('keeps the autocomplete attribute reactive', () => {
    const model = ref('Ada')
    const autocomplete = ref<string | null>('name')
    const app = createApp(
      {
        components: defineFormInputField(),
        pageContext: createTestContext(),
        model,
        autocomplete,
      },
      {
        selector: '#app',
        template:
          '<FormInputField :model="model" :autocomplete="autocomplete" />',
      },
    )

    try {
      const input = document.querySelector<HTMLInputElement>('input')

      expect(input).toBeTruthy()
      expect(input?.getAttribute('autocomplete')).toBe('name')

      autocomplete('email')

      expect(input?.getAttribute('autocomplete')).toBe('email')

      autocomplete(null)
      expect(input?.getAttribute('autocomplete')).toBe('off')
    } finally {
      app.unbind()
    }
  })

  it('renders shared icons at the start and end of the input shell', () => {
    const model = ref('Ada')
    const app = createApp(
      {
        components: {
          ...defineIconComponents((name) =>
            name === 'iconoir:mail'
              ? '<svg viewBox="0 0 24 24"><path d="M4 6h16"/></svg>'
              : name === 'iconoir:search'
                ? '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/></svg>'
                : '',
          ),
          ...defineFormInputField(),
        },
        pageContext: createTestContext(),
        model,
      },
      {
        selector: '#app',
        template:
          '<FormInputField :model="model" icon="iconoir:mail" iconEnd="iconoir:search" />',
      },
    )

    try {
      const shell = document.querySelector('.form-block__input-shell')
      const icons = document.querySelectorAll('.form-block__input-icon')

      expect(shell).toBeTruthy()
      expect(icons).toHaveLength(2)
      expect(document.body.innerHTML).toContain('form-block__input-icon')
      expect(document.body.innerHTML).toContain('<path d="M4 6h16"></path>')
      expect(document.body.innerHTML).toContain(
        '<circle cx="11" cy="11" r="6"></circle>',
      )
    } finally {
      app.unbind()
    }
  })
})
