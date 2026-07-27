// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OptionsPanel } from '../src/components/OptionsPanel'
import { I18nProvider } from '../src/i18n/index'
import { MESSAGES } from '../src/i18n/messages'

afterEach(cleanup)

function renderPanel(deleteOriginals = false) {
  const onDeleteOriginalsChange = vi.fn()
  render(
    <I18nProvider>
      <OptionsPanel
        deleteOriginals={deleteOriginals}
        zipCount={3}
        output={{ token: '/tmp/out', label: '/tmp/out' }}
        outputFileName="merged.zip"
        onDeleteOriginalsChange={onDeleteOriginalsChange}
        onOutputFolderChange={vi.fn()}
        onOutputFileNameChange={vi.fn()}
        disabled={false}
      />
    </I18nProvider>
  )
  return { onDeleteOriginalsChange }
}

/** 언어는 브라우저 설정에 따라 갈리므로 두 사전 모두에서 찾는다 */
function checkbox() {
  return screen.getByRole('checkbox')
}

function confirmButton() {
  return screen.queryByRole('button', {
    name: new RegExp(`${MESSAGES.ko.deleteWarnConfirm}|${MESSAGES.en.deleteWarnConfirm}`),
  })
}

function dialog() {
  return screen.queryByRole('dialog')
}

describe('원본 삭제 옵션', () => {
  it('기본값은 해제 상태다', () => {
    renderPanel()
    expect(checkbox()).not.toBeChecked()
    expect(dialog()).toBeNull()
  })

  it('켜려고 하면 곧바로 켜지지 않고 경고를 띄운다', async () => {
    const user = userEvent.setup()
    const { onDeleteOriginalsChange } = renderPanel()

    await user.click(checkbox())

    expect(dialog()).not.toBeNull()
    expect(onDeleteOriginalsChange).not.toHaveBeenCalled()
  })

  it('경고에서 확인해야 켜진다', async () => {
    const user = userEvent.setup()
    const { onDeleteOriginalsChange } = renderPanel()

    await user.click(checkbox())
    await user.click(confirmButton()!)

    expect(onDeleteOriginalsChange).toHaveBeenCalledWith(true)
    expect(dialog()).toBeNull()
  })

  it('취소하면 꺼진 채로 남는다', async () => {
    const user = userEvent.setup()
    const { onDeleteOriginalsChange } = renderPanel()

    await user.click(checkbox())
    const cancel = screen.getByRole('button', {
      name: new RegExp(`${MESSAGES.ko.cancel}|${MESSAGES.en.cancel}`),
    })
    await user.click(cancel)

    expect(onDeleteOriginalsChange).not.toHaveBeenCalled()
    expect(dialog()).toBeNull()
  })

  it('Escape로도 취소된다', async () => {
    const user = userEvent.setup()
    const { onDeleteOriginalsChange } = renderPanel()

    await user.click(checkbox())
    await user.keyboard('{Escape}')

    expect(onDeleteOriginalsChange).not.toHaveBeenCalled()
    expect(dialog()).toBeNull()
  })

  it('끄는 것은 확인 없이 바로 반영된다', async () => {
    const user = userEvent.setup()
    const { onDeleteOriginalsChange } = renderPanel(true)

    await user.click(checkbox())

    expect(onDeleteOriginalsChange).toHaveBeenCalledWith(false)
    expect(dialog()).toBeNull()
  })

  it('경고 문구에 삭제될 ZIP 개수가 들어간다', async () => {
    const user = userEvent.setup()
    renderPanel()
    await user.click(checkbox())

    const body = dialog()!.textContent ?? ''
    expect(body).toContain('3')
  })
})
