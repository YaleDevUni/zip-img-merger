const { execFileSync } = require('child_process')
const path = require('path')

/**
 * electron-builder는 유효한 "Developer ID Application" 인증서를 찾지 못하면
 * macOS 서명을 통째로 건너뛴다. 서명이 전혀 없는 앱은 macOS 15+/26에서
 * "Apple이 악성코드 포함 여부를 확인할 수 없습니다"로 차단되고,
 * 기본 버튼이 "휴지통으로 이동"이라 앱이 삭제되기까지 한다.
 *
 * 그래서 여기서 ad-hoc 서명(`--sign -`)을 직접 적용한다.
 * ad-hoc 서명된 앱은 빌드한 이 맥에서만 실행된다.
 * 다른 사람에게 배포하려면 Developer ID 서명 + 공증(notarization)이 필요하다.
 */
exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return

  // mac.identity가 설정돼 있으면 electron-builder가 진짜 인증서로 서명한다.
  // 그 위에 ad-hoc 서명을 덮어쓰면 Developer ID 서명이 날아가고 공증도 깨진다.
  const identity = context.packager.config?.mac?.identity
  if (identity !== null) {
    console.log(`  • skipped ad-hoc signing  reason=mac.identity is set (${identity})`)
    return
  }

  const appPath = path.join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`
  )
  const entitlements = path.join(
    context.packager.info.projectDir,
    'build',
    'entitlements.mac.plist'
  )

  execFileSync(
    'codesign',
    [
      '--force',
      '--deep',
      '--sign', '-',
      '--options', 'runtime',
      '--entitlements', entitlements,
      appPath,
    ],
    { stdio: 'inherit' }
  )

  // 로컬 빌드에 quarantine 속성이 붙어 있으면 제거한다
  try {
    execFileSync('xattr', ['-cr', appPath], { stdio: 'ignore' })
  } catch {
    // xattr가 없거나 지울 속성이 없는 경우 — 무시
  }

  console.log(`  • ad-hoc signed  file=${appPath}`)
}
