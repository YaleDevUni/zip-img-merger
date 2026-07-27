// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nProvider } from '../src/i18n/index'
import { MESSAGES } from '../src/i18n/messages'

// 플랫폼 감지 대신 능력 플래그를 직접 조작해 양쪽 변형을 모두 검증한다
const { mockPlatform } = vi.hoisted(() => ({
  mockPlatform: {
    kind: 'web' as 'web' | 'electron',
    supportsPathInput: false,
    deletesToTrash: false,
    available: true,
    pickFolder: vi.fn(async () => null),
    folderFromDrop: vi.fn(async () => null),
    folderFromPath: vi.fn(() => null),
    scanFolder: vi.fn(),
    merge: vi.fn(),
    onProgress: vi.fn(() => () => {}),
  },
}))

vi.mock('../src/platform/index', () => ({ platform: mockPlatform }))

const { OptionsPanel } = await import('../src/components/OptionsPanel')

beforeEach(() => {
  mockPlatform.deletesToTrash = false
  mockPlatform.supportsPathInput = false
})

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

const checkbox = () => screen.getByRole('checkbox')
const dialog = () => screen.queryByRole('dialog')

/** 언어는 브라우저 설정에 따라 갈리므로 두 사전 모두에서 찾는다 */
function byEitherLang(ko: string, en: string) {
  return new RegExp(`${ko}|${en}`)
}

const confirmButton = () =>
  screen.getByRole('button', {
    name: byEitherLang(MESSAGES.ko.deleteWarnConfirm, MESSAGES.en.deleteWarnConfirm),
  })

describe('원본 정리 옵션', () => {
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
    await user.click(confirmButton())

    expect(onDeleteOriginalsChange).toHaveBeenCalledWith(true)
    expect(dialog()).toBeNull()
  })

  it('취소하면 꺼진 채로 남는다', async () => {
    const user = userEvent.setup()
    const { onDeleteOriginalsChange } = renderPanel()

    await user.click(checkbox())
    await user.click(
      screen.getByRole('button', { name: byEitherLang(MESSAGES.ko.cancel, MESSAGES.en.cancel) })
    )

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

  it('경고 문구에 대상 ZIP 개수가 들어간다', async () => {
    const user = userEvent.setup()
    renderPanel()
    await user.click(checkbox())

    expect(dialog()!.textContent ?? '').toContain('3')
  })
})

describe('플랫폼별 문구', () => {
  it('휴지통으로 가는 환경에서는 복구 가능하다고 안내한다', async () => {
    mockPlatform.deletesToTrash = true
    const user = userEvent.setup()
    renderPanel()

    await user.click(checkbox())
    const text = dialog()!.textContent ?? ''

    const expected = [MESSAGES.ko.deleteWarnBodyTrash(3), MESSAGES.en.deleteWarnBodyTrash(3)]
    expect(expected.some(m => text.includes(m))).toBe(true)
  })

  it('휴지통이 없는 환경에서는 되돌릴 수 없다고 경고한다', async () => {
    mockPlatform.deletesToTrash = false
    const user = userEvent.setup()
    renderPanel()

    await user.click(checkbox())
    const text = dialog()!.textContent ?? ''

    const expected = [MESSAGES.ko.deleteWarnBody(3), MESSAGES.en.deleteWarnBody(3)]
    expect(expected.some(m => text.includes(m))).toBe(true)
  })

  it('체크박스 라벨도 환경에 따라 달라진다', () => {
    mockPlatform.deletesToTrash = true
    renderPanel()
    expect(
      screen.getByText(byEitherLang(MESSAGES.ko.deleteOriginalsTrash, MESSAGES.en.deleteOriginalsTrash))
    ).toBeInTheDocument()

    cleanup()

    mockPlatform.deletesToTrash = false
    renderPanel()
    expect(
      screen.getByText(byEitherLang(MESSAGES.ko.deleteOriginals, MESSAGES.en.deleteOriginals))
    ).toBeInTheDocument()
  })
})
