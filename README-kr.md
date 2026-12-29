# Clairveil DApp

저장소 버전: `0.6.1`. SDK 작업 트리 명령은 `clairveiljs@0.6.1`을 요구합니다. 커스터디 DApp 번들은 `vendor/custody-sdk.json`에 기록한 기존 검증 SDK archive와 무결성을 유지하며 해당 archive의 패키지 메타데이터 버전은 `0.3.1`입니다.

영문 버전: [README.md](./README.md)

메인 샘플 `/`의 기존 Wallet Session, Clair, Veiled, Privacy Events 레이아웃에서 Clairveil Custody로 개인정보 작업을 처리합니다. 별도 커스타디 화면이나 실행 명령은 없습니다. Keplr/MetaMask는 일반 체인 계정과 공개 거래 서명을, 확장은 개인정보 키·노트·승인·노트 선택·예약·증명을 담당합니다.

EVM에서 **Request custody connection**을 누르면 기본으로 MetaMask를 연결합니다. Keplr를 사용하려면 EVM 선택 후 먼저 **Connect Keplr (EVM)**을 누르고 커스터디 연결을 요청하세요. 지갑을 바꾸려면 **Disconnect**로 연결을 해제하세요. Cosmos는 기존대로 Keplr를 사용합니다.

MetaMask는 [EIP-6963 지갑 탐색](https://eips.ethereum.org/EIPS/eip-6963)을, Keplr는 `window.keplr.ethereum`을 사용합니다. 선택한 제공자를 찾을 수 없거나 여러 개면 연결을 중단합니다. 연결을 해제할 때까지 거래 서명, 잔액과 영수증 조회, 계정과 네트워크 변경 감시에 같은 제공자를 사용합니다.

커스터디는 금고의 독립 시드로 차폐 주소를 만듭니다. `marood`에서 사용한 EVM 계정을 연결해도 차폐 주소가 다를 수 있습니다. **Read approved privacy address**에서 실제 수신 주소를 확인하세요. 페이지에서 루트 서명을 요청하지 않습니다.

## 메인 샘플 빌드와 실행

Node 22.16 이상을 사용하고 `npm ci`로 샘플 의존성을 준비하세요. `npm run build:dapp`, 번들 최신성 검사와 합성 테스트는 `vendor/`에 포함한 고정 SDK archive를 `@clairveil/custody-sdk`로 설치해 사용하므로 custody 체크아웃이나 실행 중인 체인이 필요하지 않습니다. `vendor/custody-sdk.json`에 SHA-512 무결성과 upstream 소스 출처를 기록합니다. 커스타디가 고정한 것과 동일한 미출시 SDK 스냅샷이며 새 SDK 구현이나 배포 버전이 아닙니다. archive에 Apache-2.0 라이선스가 포함되어 있습니다.

로컬 지갑 테스트를 하려면 먼저 형제 `clairveil-custody` 저장소의 V2 후보를 준비·선택하고 기존 로컬 체인·prover를 준비합니다. Custody V2 빌드 안내에 따라 정확한 확장 origin용으로 고정한 native witness·verifier kit를 준비한 뒤 일회용 Chrome/Chromium profile에 선택한 후보의 `extension` 디렉터리와 Keplr 또는 MetaMask를 로드하세요. 현재 profile은 Cosmos·EVM의 입금·전송·출금을 지원하고 승인한 network descriptor에 명시된 경우 typed user/self-view disclosure 조회를 지원합니다. 호스트 SDK 고정값은 커스타디 저장소의 `tests/custody/sdk-package.json`이 계속 소유하며, 로컬 시작 시 샘플 archive와 일치해야 합니다.

```bash
npm start
# 메인 샘플: http://127.0.0.1:4320/
# 합성 bridge·session·메인 화면·프록시 통합 회귀 검사:
npm run test:custody
# 전체 샘플 회귀 검사:
npm run test:dapp
```

`npm start` / `npm run dev` / `npm run start:local`은 `public/dapp-entry.jsx` → 기존 `public/dapp-view.jsx`와 `public/sample-custody-app.js`를 빌드하고 `server.js`로 기존 `public/index.html`, `styles.css`를 제공합니다. 이 실행 명령들은 `build:dapp:local` (`tools/build-dapp.mjs --audit-host`)을 사용해 호스트 manifest·기록된 모든 파일·고정 SDK archive·설치 SDK·consumer lock·소스 patch를 확인한 뒤 공개 custody-provider·dapp·chain-wallet export를 번들링합니다. 아티팩트가 없거나 다르면 빌드를 중단합니다. `CLAIRVEIL_CUSTODY_DIR`와 `CLAIRVEIL_AUDIT_HOST_DIR`는 Custody 저장소·명시적 V2 빌드를 선택하며 `CC003_CONSUMER_DIR`와 `CC003_SDK_TARBALL`은 같은 고정 SDK byte의 위치만 바꿀 수 있습니다. 이 명령은 형제 호스트 재빌드, SDK 설치, 체인 시작·초기화, 계정 충전을 하지 않습니다.

터미널을 바꿔도 로컬 빌드 선택을 유지하려면 `.custody-build/audit-host.json`에 `version: 1`, `directory`, `buildSha256` 세 필드를 저장합니다. 디렉터리는 절대 경로 또는 Custody 저장소 기준 상대 경로이며, 해시는 해당 빌드 `build-evidence.json`의 소문자 SHA-256입니다. Git에서 제외된 이 로컬 설정은 원본 빌드와 증거를 보존합니다. 선택 순서는 명시적인 `CLAIRVEIL_AUDIT_HOST_DIR` 환경변수, 이 로컬 파일, 둘 다 없을 때의 `.spike-build/audit-field-host`입니다. 설정이 잘못됐거나 선택한 빌드가 없거나 해시가 달라지면 다른 빌드를 선택하지 않고 시작을 중단합니다. SDK·빌드 파일 검사는 모두 유지됩니다. 생성된 `custody-build.json`에는 로컬 선택 파일의 해시도 기록되며, 이것이 새로운 체인·지갑 검증을 의미하지는 않습니다.

`start:local`도 이미 준비된 서비스를 사용하는 같은 커스타디 샘플을 엽니다. 과거 체인 초기화 runner를 호출하지 않습니다.

커스터디 체인 프록시는 서버 시작 시 `public/custody-profiles.json`을 읽고, Cosmos 단일 broadcast를 포함한 두 transport의 RPC/REST 요청에 해당 주소를 사용합니다. 포트가 명시된 HTTP loopback origin만 허용하며, 주소가 없거나 잘못되면 시작을 중단합니다. 다른 호스트 배포를 선택하면 다시 빌드하고 서버를 재시작해야 합니다.

브라우저는 두 V2 descriptor와 고정 artifact manifest를 포함할 수 있도록 네트워크 프로필 JSON을 최대 64 KiB까지 읽습니다. 이보다 큰 응답은 네트워크 컨트롤을 활성화하기 전에 거절합니다.

현재 호스트의 origin 허용 정책 때문에 4320 포트를 사용합니다. 메인 화면은 `/`이며 `/custody`, `/custody.html`은 404입니다. 별도 커스타디 HTML·React·CSS, 번들 빌더·서버·화면 전용 검증 명령을 제거했습니다. 기본 브라우저 번들은 `public/app.js`, wallet-kernel, 페이지 개인정보 파생, 암호화 노트 저장소를 포함하지 않으며 페이지 개인정보 root 서명으로 대체하지 않습니다. 남아 있는 기존 컨트롤러와 테스트는 과거 소스 검증이며 메인 브라우저 진입점이 아닙니다.

## 기존 샘플 컨트롤로 테스트

사용자가 직접 누르는 모든 커스터디 버튼은 설치된 확장 작업창을 열거나 앞으로 가져온 뒤, 창 초기화가 끝나면 기존 요청을 한 번만 보냅니다. 연결·연결 해제, 승인 요청, 공개 주소·잔액 조회, 정보 공개, 상태 조회·재확인·취소, 복구 조회에 적용합니다. 창을 여는 것으로 동의를 승인하거나 금고 잠금을 해제하지 않습니다. 연결 설정은 사이트의 공개 network descriptor를 보내 등록 승인을 기다린 뒤 기존 연결 요청을 보내며, 다른 버튼은 창 표시만 먼저 수행합니다. 자동 폴링과 일반 지갑·체인 버튼은 포커스를 옮기지 않습니다. 같은 브라우저에서 호환 확장이 응답하지 않으면 커스터디 변경 요청을 보내지 않고 설치·활성화 안내를 표시합니다. 브리지 업데이트 후에는 unpacked 확장과 이 페이지를 새로고침하세요.

1. **Wallet Session**에서 Cosmos 또는 EVM을 선택하고 **Request custody connection**을 누릅니다. 한 번의 클릭으로 공개 network descriptor를 보내고, 커스터디 계정 생성·잠금 해제와 필요한 네트워크 등록을 진행하며, 페이지에 일반 지갑 연결이 없으면 Keplr/MetaMask를 연결한 뒤 별도의 사이트 연결 요청을 보냅니다. 페이지 새로고침 직후에도 같은 흐름으로 동작합니다. 네트워크 등록 거절이나 일반 지갑 연결 실패 시 사이트 권한 요청 전에 멈춥니다. 샘플을 표시하는 같은 브라우저에 두 확장이 설치되어 있어야 합니다. 입금 전 커스터디의 독립 백업 저장·검증을 완료하세요.
2. 커스터디에서 사이트 연결을 승인해 선택한 권한을 부여합니다. 전체 작업 체크박스는 기본 선택이며 주소·잔액·전송·출금과 profile이 지원하는 공개 권한만 요청합니다. 입금 권한만 요청하려면 연결 요청 전에 해제합니다. 승인한 네트워크는 잠금 해제·재시작 후 커스터디 드롭다운에 유지됩니다. 같은 descriptor는 다시 등록하지 않고, 같은 네트워크 ID의 설정이 달라지면 거절합니다. 페이지 새로고침은 이전 커스터디 handle을 폐기하며 다음 명시적 연결 클릭은 거래를 재실행하지 않고 새 동의를 요청합니다. 연결 시 privacy root를 서명하지 않습니다. **Read approved privacy address**로 허용된 shielded 주소를 조회합니다.
3. **Clair**의 입금 수량에 명시적 V2 profile의 정수 1–340282366920938463463374607431768211455 최소 단위(legacy profile은 uint64 한도)를 입력하고 **Request deposit approval**을 누릅니다. 커스타디에서 목적지·수량·원격 prover witness 공개를 검토합니다. 작업 영역에서 승인·증명 진행 상황을 확인하고 구체 단계가 준비되면 **Sign approved step in chain wallet**을 명시적으로 누릅니다. 커스타디의 `confirmed`만 검증된 체인 효과를 의미하며 지갑 해시만으로 완료를 표시하지 않습니다.
4. 커스터디가 입금·전송 단계·출금을 확정하면 신뢰 scan을 자동 갱신합니다. Sample의 표시 잔액은 상위 전송 전체가 확정된 뒤 갱신하며 보조 단계만의 확정으로는 갱신하지 않습니다. Sample은 추가 승인 창 없이 일반 잔액과 `balance.read` 권한을 받은 비공개 잔액을 함께 갱신합니다. EVM 일반 잔액은 확정 거래 영수증의 블록(전송은 마지막 자식 거래)을 지정해 조회하므로 지갑이 캐시한 `latest` 블록의 거래 이전 잔액을 갱신 완료 값으로 표시하지 않습니다. 영수증이 없거나 일치하지 않으면 `latest`로 대체하지 않고 잔액 조회 실패를 표시합니다. 동기화 중에는 **Updating balance…**를 표시하며 대기 시간을 늘려 합계 조회를 최대 여섯 번 수행합니다. 현재 검증된 응답만 금액을 표시하며 unknown/incomplete는 0이 아닙니다. 갱신 실패 시에도 거래 확정을 유지하고 커스터디의 scan을 갱신한 뒤 **Refresh private balance**로 수동 재조회할 수 있습니다. 일반 지갑 연결 시에도 일반 잔액을 자동 조회합니다. 잔액 재조회는 거래에 서명하거나 다시 제출하지 않습니다. Raw note·scan cache·비공개 백업은 확장에만 보관합니다.
5. 기존 전송 수량·shielded 수신자를 입력하고 **Request transfer approval**을 누릅니다. 비어 있는 전송 수신자는 처음에 승인된 자기 주소를 사용하지만 입력한 수신자는 보존합니다. None/Public/Recipient encrypted 모드, Amount/From/To 공개 필드, 수신자 공개 키와 self-view 체크박스를 명시적 intent에 전달합니다. Advanced를 끄면 숨겨진 입력에 이전 공개·암호화 설정이 남아 있어도 항상 `all-private`/`none`으로 요청하며, 별도의 self-view 선택은 유지합니다. 잘못된 정책이나 키는 제출 전에 고정된 SDK 스키마로 거절합니다. 0 입금 보조·자기 병합·최종 전송의 각 단계는 별도 확장 승인과 일반 지갑 제출이 필요하며 보조 단계 확인이 상위 전송 완료는 아닙니다. 출금은 입력한 일반 수신자를 보존합니다. 정확한 금액의 노트가 없어 커스터디가 승인 데이터 발급·제출 전에 `4202`를 반환하면 **Request exact-note preparation**으로 승인된 자기 shielded 주소에 해당 금액의 비공개 전송을 명시적으로 요청합니다. 준비 단계마다 별도로 승인·서명합니다. 상위 준비 전송 전체가 커스터디에서 확인되면 **Resume withdrawal approval**으로 출금을 다시 요청합니다. 중간에 폼을 편집해도 원래 금액과 수신자를 사용합니다. 폴링은 준비나 출금 재개를 자동 실행하지 않습니다. 다른 체인 작업의 실패, 이미 발급된 승인과 결과가 불명확한 요청은 제출 차단을 유지합니다.
6. 공개 조회를 명시적으로 지원하는 profile의 **Privacy Events**에서 **Next events** / **Previous events**로 오래된 이벤트부터 30건씩 탐색합니다. **Refresh Events**는 현재 페이지를 갱신합니다. 조회 실패 시 현재 페이지를 유지하고 네트워크 변경 시 대기 중인 페이지 응답을 폐기합니다. 목록의 이벤트를 선택하거나 확인된 전송 해시(EVM은 Ethereum `0x` 해시)를 입력한 뒤 User/Self-view를 선택합니다. 직접 입력한 해시는 `0x` 접두사 유무와 관계없이 제출 전에 Cosmos는 접두사 없는 소문자 hex, EVM은 `0x`가 붙은 소문자 hex로 정규화합니다. 잘못된 해시는 작업 생성이나 후속 요청 차단 없이 로컬에서 거절합니다. EVM에는 Cosmos envelope 해시가 아닌 Ethereum 거래 해시를 입력해야 합니다. EVM 이벤트를 선택하면 크기·시간을 제한한 읽기 전용 체인 조회로 Cosmos envelope 해시를 별개의 Ethereum 해시에 연결합니다. 연결이 없거나 모호하거나 실패하면 요청을 비활성화합니다. 이벤트 선택만으로 공개를 요청하지 않습니다. **Fields to request**에서 Amount·From·To 중 조회할 필드를 선택합니다. 기존 공개 버튼은 trusted preview·release 승인을 포함하여 선택한 필드만 커스터디에 요청합니다. 초기 선택은 Amount이며, 금액 없이 From 또는 To만 공개된 거래도 해당 필드만 요청할 수 있습니다. 아무 필드도 선택하지 않으면 요청하지 않습니다. 페이지에서 공개 scalar나 원시 event/witness 입력으로 복호화하지 않습니다. 페이지 전달 또는 trusted-wallet 전용 표시를 선택할 수 있습니다. 승인·검증된 page 전달 결과는 작업·거래·공개 영역·전달 대상·필드가 현재 선택과 일치할 때만 선택한 값과 검증 정보를 표시합니다. 이벤트·직접 입력한 해시·공개 영역·전달 대상·필드를 바꾸면 공개된 값을 모두 지우고 늦은 응답도 차단하며, 이전 선택으로 되돌려도 과거 결과를 다시 표시하지 않습니다.
7. 재시작 뒤 기존 작업을 조회하려면 연결 전에 Wallet Session에 공개 작업 ID를 입력합니다. 고정된 SDK가 제출 전에 ID의 정규 인코딩과 중복을 검증하므로 입력 오류는 즉시 수정해 다시 요청할 수 있습니다. 새 복구 동의는 작업 생성·제출 권한을 주지 않습니다. 지원 profile에서는 저장한 백업 쌍을 검증하고 신뢰된 재스캔을 완료하면 복원된 사용 가능 노트를 지출할 수 있습니다. 알려진 미결 거래의 입력은 계속 보호합니다. 이전 키 복사본이나 알려지지 않은 과거 서명 권한을 무효화하지는 않습니다.

연결을 승인받기 전에 알고 있는 대기 연결 요청을 더 이상 조회할 수 없으면(`4103`) 폴링을 멈추고 **Connection request unavailable**을 표시합니다. **Request custody connection**으로 새 동의를 요청하거나 **Disconnect**로 지갑 선택에 돌아갈 수 있습니다. 마지막 host snapshot을 보존하며 작업의 최종 상태를 임의로 만들지 않습니다. 자동 재시도는 하지 않으며 응답이 불명확한 변경 요청·발급된 승인 데이터·미확정 체인 거래를 해제하지 않습니다. 커스터디에서 새 사이트 연결을 승인하고 독립 백업 검증을 마친 뒤 입금하세요.

입금 접수가 operation ID 없이 `4114`(`BACKUP_REQUIRED`)를 반환하면 커스터디의 **저장한 백업 확인**에서 저장한 파일과 별도 복구 코드를 검증한 뒤 입금을 직접 다시 요청하세요. 백업 생성·다운로드만으로는 검증되지 않습니다. 이 거절은 승인된 연결과 입금 버튼을 유지하지만 timeout·결과 불명확한 제출은 계속 재시도를 차단합니다.

입금 승인 창을 열기 전에 연결 만료 시각과 인증된 연결 동의를 다시 확인합니다. 연결이 만료되거나 끊겼으면 입금을 전송하지 않으며, **Reconnect custody**로 새 사이트 승인을 받은 뒤 입금을 직접 다시 요청할 수 있습니다. 이전 session을 안전하게 초기화할 수 있을 때만 다시 연결을 제공하고 결과 불명확한 변경 요청과 미확정 거래는 계속 차단합니다.

일반 투명 잔액·송금 컨트롤은 개인정보 동의와 별개입니다. **Disconnect**는 일반 지갑만 연결했거나 커스터디 작업이 정리된 세션을 초기화하고 새로고침 없이 지갑·네트워크 선택으로 돌아갑니다. 연결·공개 조회 작업의 실패 또는 만료가 확정되었고 체인 승인 데이터나 제출 시도가 없으면 연결 해제와 일반 송금도 허용합니다. 연결 거절 후에는 권한·복구 ID를 수정하여 새 연결을 명시적으로 요청할 수 있고, 공개 조회 실패 후에는 입력을 고쳐 다시 조회하거나 권한이 있는 다른 개인정보 작업을 요청할 수 있습니다. 자동 재시도는 하지 않으며, 요청 결과가 불명확하면 차단을 유지합니다. 미확정 커스터디 작업이 있으면 연결 해제·초기화를 막고 작업 ID와 제출 상태를 보존하여 먼저 확인하도록 합니다. 공개 송금의 미확정 기록은 연결 해제·재연결 뒤에도 유지합니다. 공개 송금, 커스터디 작업 생성·제출 요청과 공개 송금 확인은 체인 계정별 배타적 브라우저 Web Lock을 공유합니다. 각 동작은 잠금 안에서 저장된 미확정 송금을 다시 읽으며, 다른 탭이 사용 중이면 지갑 호출을 대기열에 넣지 않습니다. storage/focus 이벤트로 다른 탭의 화면도 갱신합니다. 공개 송금 시도는 EVM 지갑 제출 또는 Cosmos 브로드캐스트 직전에 저장합니다. 입력 오류, 사전 조회 실패, Cosmos 서명 실패와 명시적인 EIP-1193 사용자 거절은 미확정 기록을 남기지 않습니다. 일반 Cosmos 송금은 높이 0의 CheckTx 응답이 SDK 잔액·수수료 부족 코드(5/13)이고 해시가 제출한 바이트와 일치할 때만 미확정 기록을 지웁니다. 이후 사용자가 명시적으로 재시도할 수 있습니다. 중복 캐시·시퀀스 오류, 알 수 없는 오류, 잘못된 응답과 해시 불일치는 미확정으로 유지합니다. Cosmos 거래 해시는 서명한 바이트에서 계산해 브로드캐스트 전에 저장합니다. 응답 유실·중복·해시 불일치에도 새로고침 후까지 해당 해시를 보존하며, **Reconcile send tx**은 저장한 해시로 조회해 일치하는 체인 포함을 확인한 뒤에만 차단을 해제합니다. 결과가 불명확하면 확인 전까지 차단을 유지하며 자동 재시도하지 않습니다. 공개 제출에는 Web Locks와 쓰기 가능한 localStorage가 필요합니다. Auditor·relay payload·개인 캐시 UI는 커스터디 화면에서 제외합니다. 별도의 로컬 테스트 계정 패널은 공개 정보만 표시합니다.

**Local Signer**는 기존 테스트 계정 선택·일반 주소·테스트 shielded 주소·공개 잔액을 표시합니다. 동일 origin 서버에서 로컬 테스트 signer 관리를 활성화한 경우에만 패널을 표시하고, 계정 조회는 transport·체인 ID·denom(EVM은 EVM 체인 ID도 포함)이 선택한 프로필과 일치해야 합니다. 지갑 연결 없이 테스트 키를 선택하거나 **Refresh**로 갱신할 수 있습니다. 선택은 연결된 지갑이나 커스터디 계정을 바꾸지 않습니다. 테스트 shielded 주소는 별도 로컬 signer 계정의 주소입니다. 패널은 공개 계정·주소 API와 선택한 체인의 일반 잔액 프록시만 조회하고 raw note·private scalar·계정 생성·서명·자금 지급은 요청하지 않습니다. 잔액 조회 실패는 알 수 없음으로 표시하고 계정·네트워크 변경 뒤 도착한 응답은 버립니다. Cosmos는 기존 `init-out` 주소 메타데이터를 사용하며, 없으면 EVM과 마찬가지로 기존 테스트 키 저장소에서 허용된 공개 계정 목록을 읽고 키를 생성하지 않습니다.

연결·복구·전송·출금·공개 intent는 제출 및 미확정 요청 상태 진입 전에 고정된 SDK 스키마로 검증합니다. 로컬에서 거절된 shielded 주소는 새로고침 없이 수정할 수 있고, 제출 이후 오류에는 미확정 차단을 유지합니다. 네트워크·계정 변경, 잠금·무효화, pagehide는 늦은 응답을 차단하고 세션·provider 자원을 정리합니다. 자동 상태 조회는 버튼을 유지하고 겹치는 조회를 하나로 합칩니다. 명시적 동작은 진행 중인 조회가 끝난 뒤 최신 상태를 다시 확인합니다. 기존 제출 시도의 체인 확인이 필요하면 제한된 대사를 함께 요청합니다. 연결별 작업당 최대 6회, 5/10/20/30초 간격으로 늘려 확인하며 host가 실행 중이라고 응답하면 중복 요청하지 않습니다. 해시가 없는 제출과 승인된 복구 조회에도 적용합니다. 커스터디가 검증한 `confirmed`만 성공과 거래 해시에 반영합니다. 횟수를 소진해도 미확정 차단과 수동 대사는 유지하고, 연결 무효화 시 자동 확인을 중단합니다. 폴링으로 연결·승인 요청·새 작업 준비·서명을 하지 않습니다. 동일 origin Cosmos 프록시는 제한된 읽기와 한 번의 제한된 broadcast를 제공하고 broadcast를 재시도하지 않습니다. 다른 로컬 서버 helper는 별도로 켜는 기존 백엔드 기능이며 메인 화면 개인정보 실행 경로가 아닙니다.

**Faucet**은 `/api/config`에서 기능이 활성화되어 있고 transport·체인·denom이 선택한 커스터디 프로필과 일치할 때 기존 동일 origin `/api/faucet`을 호출합니다. 기존 로컬 테스트 백엔드를 해당 체인으로 설정해 활성화해야 하며 샘플이 자동으로 기능을 켜거나 자금을 지급하지 않습니다. 표시 단위의 소수 수량을 정확한 최소 단위 정수로 변환합니다. 사용자가 명시적으로 요청할 때 연결된 일반 지갑에 지급하며 계정별 제출 잠금을 공유합니다. 결과가 불명확한 요청은 탭·재연결·새로고침을 넘어 보존하고 자동 재시도하지 않습니다. 크기·시간·동일 origin 제한을 적용한 HTTP 오류 본문에서 CheckTx 근거를 보존합니다. Cosmos SDK 잔액·수수료 부족 거절(코드 5/13, 높이 0, 유효한 거래 해시)이 명확할 때만 차단을 해제하여 사용자가 다시 요청할 수 있습니다. 중복·시퀀스 오류 등 불명확한 CheckTx 응답은 해시를 새로고침 후에도 유지합니다. 일반 HTTP 오류·잘못된 본문·응답 유실은 차단을 유지합니다. 저장된 해시가 있으면 **Check faucet transaction**으로 체인에서 확인합니다. 응답이 유실되어 해시도 없으면 로컬 signer에서 직접 확인해야 합니다. 키 생성·로컬 helper를 통한 서명·auditor 관리 기능은 메인 화면에 포함하지 않습니다.

생성된 `custody-build.json`은 메인 화면 asset·공개 입력·정확한 호스트/SDK 바이트를 묶습니다. 제거한 별도 화면의 호스트 증거로 통합 페이지를 검증했다고 간주할 수 없습니다. 합성 테스트·스키마/빌드 검사·HTTP smoke는 실제 Keplr/MetaMask 거래 E2E, 독립 브라우저 키 격리/보안 검토, 운영 릴리스 준비와 별개이며 새 페이지 기준으로 다시 검증해야 합니다.

## 기존 체인·서버 참고 자료

아래 내용은 남아 있는 기존 컨트롤러·서버 기능과 과거 체인 설정을 설명합니다. 메인 커스타디 사용 순서가 아닙니다. 체인·프로필 설정 변경은 고정 커스타디 호스트를 갱신하지 않으며 기본 페이지는 `public/app.js`를 로드하지 않습니다. 활성 커스타디 금고·작업 아래의 체인을 초기화하지 마세요. 현재 연동 테스트에는 커스타디 저장소의 호스트 준비 안내를 따릅니다.

## 시작하기: 체인을 준비하고 웹 설정하기

Clairveil privacy module과 호환되는 query, transaction, prover contract를 제공하는 체인을 사용합니다. 이미 배포된 체인에 연결하거나 직접 체인을 띄울 수 있습니다. 체인 운영자가 제공한 메타데이터와 endpoint 주소를 준비하세요. 일반 Cosmos/EVM RPC만으로는 Clairveil 기능을 사용할 수 없습니다.

[Clairveil Core 저장소](https://github.com/DELIGHT-LABS/clairveil)는 재사용 가능한 module과 로컬 테스트용 reference chain을 제공합니다. 이 체인을 테스트에 사용하거나, 같은 contract를 제공하는 다른 체인을 사용할 수 있습니다.

### 1. 웹 의존성 설치

현재 샘플은 로컬 ClairveilJS checkout을 참조합니다. 디렉터리를 다음처럼 나란히 둡니다.

```text
workspace/
  clairveil-samples/   # 이 저장소
  clairveiljs/        # JavaScript SDK
  clairveil/          # 선택: Core reference chain과 로컬 Go helper
```

샘플 루트에서 SDK와 웹 의존성을 설치합니다.

```bash
cd ..
git clone https://github.com/DELIGHT-LABS/clairveiljs.git clairveiljs
cd clairveiljs
git checkout 816f5826dbeb178b70019a3a2677852f60d1f0a6
npm ci
cd ../clairveil-samples
npm ci
npm run build:dapp
```

이미 SDK가 있으면 `npm ci` 전에 `816f5826dbeb178b70019a3a2677852f60d1f0a6` 커밋을 체크아웃하세요. 이 `0.6.1` 커밋은 두 EVM 지갑의 `signEvmPrivacyRoot`, Core v0.6.1 V2와 Cosmos v0.4 입금 계약을 지원합니다. React 테스트의 jsdom과 고정된 SDK의 ES 모듈 의존성을 모두 지원하려면 Node.js `^22.16.0 || >=24.0.0`와 npm이 필요합니다. Node.js 22.x 중 22.16 이상을 권장합니다.

### 2A. 이미 실행 중인 체인 테스트

체인은 해당 체인 저장소의 방법대로 실행합니다. Samples에서는 체인에 맞는 환경변수 예제를 선택하세요.

- [Cosmos 환경변수 예제](.env.cosmos.example) · [Cosmos 연결 안내](docs/connect-cosmos-kr.md)
- [EVM 환경변수 예제](.env.evm.example) · [EVM 연결 안내](docs/connect-evm-kr.md)

```bash
# 둘 중 하나만 선택 (기존 .env가 있으면 먼저 백업):
cp .env.cosmos.example .env
# 또는: cp .env.evm.example .env
```

복사한 `.env`에 체인 ID, RPC/REST, prover, denom/decimals, prefix 및 wallet별 설정을 채웁니다. 그런 다음 새 shell의 samples 루트에서 실행합니다.

```bash
set -a
source .env
set +a
npm start
```

예제는 공개 HTTPS endpoint와 local helper 비활성화를 기본으로 합니다. 로컬 HTTP 테스트는 transport별 연결 안내를 먼저 따르세요. EVM local 모드는 browser bootstrap 중 공개 test key를 자동 복구할 수 있으므로 활성화 전에 호환 CLI와 격리된 test home을 설정해야 합니다. 필수 변수와 제한사항은 EVM 가이드에 명시했습니다.

환경변수 변경 후 서버를 재시작하고 브라우저를 새로고침하세요. 브라우저는 `/api/health` 응답의 `config` 필드를 읽고, `/api/config`에서 생성된 profile을 확인할 수 있습니다. 이 방식에서는 JSON을 수정하지 않습니다. 정적 호스팅을 별도로 선택한 경우에만 아래 static configuration 안내의 `public/dapp-config.json`을 사용합니다.

### 2B. Clairveil reference chain을 로컬에서 실행

Git, Make, Go 1.25.13, Python 3.9+, Bash, curl, Node.js 22.x 중 22.16 이상 또는 24 이상, npm을 준비하세요. Circuit 생성과 장비 요구사항은 Core [시작 안내](https://github.com/DELIGHT-LABS/clairveil/blob/main/docs/clairveil-getting-started.md)를 참고하되 실제 checkout한 Core ref의 문서를 기준으로 사용하세요.

1단계를 마친 뒤 samples 옆에 Core를 clone하고 samples의 로컬 runner를 실행합니다.

이전에 export한 `CLAIRVEIL_*`, `CLAIRVEILD_BIN`, `CHAIN_ID` 설정이 없는 새 터미널을 사용하고, 이 실행 방식에서는 2A의 `.env`를 source하지 마세요. 셸 시작 파일에서 해당 변수를 export한다면 현재 세션에서 먼저 해제하세요. 설정된 터미널에서 자식 셸만 실행하면 기존 환경변수를 그대로 상속합니다. Runner는 기존 transport, endpoint, 단위, signer override를 초기화하지 않으므로, 값이 남아 있으면 로컬 Core 체인이 시작되어도 웹은 이전 체인이나 원격 prover에 계속 연결될 수 있습니다.

```bash
# clairveil-samples에서:
cd ..
git clone https://github.com/DELIGHT-LABS/clairveil.git clairveil
cd clairveil
# 초기화 전에 이 샘플과 호환되는 공개된 Core ref를 선택합니다.
# 새 릴리스 사용 전 checkout한 Core 문서와 SDK contract를 확인하세요.
cd ../clairveil-samples
export CLAIRVEIL_HOME=/tmp/clairveil-dapp-local
export CHAIN_ID=clairveil-local-2
CLAIRVEIL_DAPP_HOST=127.0.0.1 npm run start:local
```

Runner가 Core에서 `make init`을 호출합니다. 이 과정에서 binary build/install, test account와 audit key 초기화, circuit artifact 생성을 수행합니다. 이어 reference chain, transfer/withdraw prover, samples deposit prover, 이 웹앱을 띄웁니다. 별도로 `make init`을 먼저 실행할 필요는 없습니다. 최초 circuit 생성은 시간이 걸릴 수 있습니다.

| 서비스 | 기본 주소 |
| --- | --- |
| CometBFT RPC / Cosmos REST | `http://127.0.0.1:26657` / `http://127.0.0.1:1317` |
| Transfer/withdraw prover | `http://127.0.0.1:8080` |
| Local Cosmos deposit prover | `http://127.0.0.1:8090` |
| Samples 웹 및 same-origin prover proxy | `http://127.0.0.1:5173` |

이 모드는 서버에서 chain profile을 자동으로 제공합니다. `go.mod`는 local deposit/auditor helper용이며 `../clairveil`의 Core를 참조합니다. 정적 웹으로 체인을 테스트할 때는 Go나 로컬 Core checkout이 필요하지 않습니다.

`npm run start:local`은 실행할 때마다 초기화를 호출하며, 기존 chain home을 백업한 뒤 새로 만듭니다. 기존 체인을 초기화 없이 사용하려면 체인/prover를 유지한 채 2A 방식 또는 아래 수동 서버 설정으로 웹만 실행하세요. 로컬 stack 종료는 Ctrl+C입니다. 체인을 reset했다면 예전 note를 재사용하지 말고 웹의 Reset & Rescan과 새로운 test session/cache를 사용하세요.

Transfer/withdraw prover가 artifact를 로딩하는 동안 웹이 먼저 열릴 수 있습니다. Proof 요청 전 두 prover의 health를 확인하세요.

```bash
curl --fail http://127.0.0.1:8080/healthz
curl --fail http://127.0.0.1:8090/healthz
```

둘 다 HTTP 200이어야 합니다. 아직 준비되지 않았다면 artifact 로딩 완료를 기다리세요. 브라우저의 `Protocol: v0.3.1 ready`는 wallet protocol contract 표시이며, 지원하는 Core v0.4 deposit route에서도 이 표기를 사용합니다.

### 3. Wallet 테스트 순서

1. 체인을 선택하고 Keplr 또는 MetaMask를 연결합니다. Chain ID, denom, endpoint가 맞는지 확인합니다.
2. Transparent account에 테스트 자금을 넣습니다. 로컬 reference server에서는 Faucet을 사용할 수 있고, 배포 체인에서는 해당 체인의 faucet 또는 자금이 있는 테스트 계정이 필요합니다. Network fee 잔액도 남겨두세요.
3. Setup Clairveil을 완료한 뒤 입력창 옆 단위로 소액 Deposit합니다. Transaction 결과와 note scan 완료를 확인합니다.
4. 다른 테스트 wallet의 shielded address로 Transfer하고, 수신 wallet에서 Scan한 뒤 transparent address로 Withdraw합니다.
5. 단계마다 tx hash, 잔액, note 상태를 확인합니다. Local admin audit decode는 local helper와 test audit key가 설정된 환경에서만 사용할 수 있습니다.

Health 실패 시 endpoint 연결, chain ID, CORS, privacy query route부터 확인하세요. Deposit이 비활성화돼 있으면 선택한 profile의 canonical deposit prover/provider와 protocol preflight를 확인합니다. 미해결 transaction이 있으면 해당 hash를 먼저 reconcile하고 다음 제출을 진행하세요.

## 파일 구조

| 파일 | 역할 |
| --- | --- |
| `public/dapp-config.json` | 정적 호스팅 시 브라우저가 읽는 runtime chain profile |
| `public/dapp-config.js` | Source/default configuration helper |
| `public/app.js` | DApp UI와 wallet event 흐름 |
| `public/app.bundle.js` | `npm run build:dapp`로 생성되는 브라우저 번들 |
| `server.js` | local test helper 서버 (faucet, local signer...) |
| `.env.example` | 로컬/server-backed 실행에서 사용할 수 있는 환경 변수 override 템플릿 |
| `test/dapp-smoke.test.js` | DApp 구조와 privacy boundary smoke test |

SDK는 형제 checkout을 `"clairveiljs": "file:../clairveiljs"`로 직접 참조합니다. 이 repository를 `clairveiljs/`, `clairveil/`과 나란히 두고 SDK 변경 후 여기서 `npm install`을 실행하세요. Lockfile은 로컬 ClairveilJS `0.3.1`을 고정하고, SDK 코드는 `public/app.bundle.js`에 bundle됩니다. Local CLI와 administrator helper는 형제 `../clairveil` Core checkout을 사용합니다.

`package.json`이나 lockfile을 바꾸지 않고 다른 로컬 ClairveilJS v0.6.1 worktree를 테스트하려면 명령에 `CLAIRVEILJS_DIR`을 지정합니다. DApp script가 선택한 package를 검증하고 로컬 `node_modules/clairveiljs` symlink만 다시 연결합니다.

```sh
CLAIRVEILJS_DIR=/absolute/path/to/clairveiljs-worktree npm run build:dapp
CLAIRVEILJS_DIR=/absolute/path/to/clairveiljs-worktree npm run test:dapp
```

## 주요 기능

- Chain profile dropdown
  - 기본 static config는 Cosmos/Keplr profile을 노출합니다.
  - Target chain이 호환되는 privacy precompile을 제공하면 MetaMask 또는 Keplr를 사용하는 EVM 프로필을 추가할 수 있습니다.
  - 선택한 profile에 따라 connect 버튼도 하나만 보입니다.
- Wallet Session
  - 현재 연결된 wallet 종류, account, signer check, copy account를 표시합니다.
- Clair
  - transparent balance 조회
  - public send
  - Deposit, 즉 transparent balance를 veiled note로 이동
- Veiled
  - typed `privacy_scan`과 전체 cursor 저장
  - batch nullifier status 조회
  - spendable-only toggle
  - Transfer, 즉 veiled send
  - Withdraw, 즉 veiled balance를 transparent account로 이동
  - self transaction/planner 단계 안내
- Disclosure
  - none
  - public
  - recipient-encrypted
  - user disclosure decode
  - sender self-view disclosure decode
  - local/admin 전용 audit disclosure decode
- Events
  - Privacy Events
  - Event Block
  - disclosure 가능한 transfer detail
- Local test helpers
  - faucet
  - alice/bob/auditor local signer
  - local CLI deposit/note scan
  - auditor test scalar/decode

## 아키텍처

```text
Browser DApp
  -> ClairveilJS browser client
    -> Cosmos REST/RPC
    -> EVM JSON-RPC
    -> Prover HTTP
    -> Cosmos canonical DepositCircuit route 또는 transport별 provider
    -> Keplr / MetaMask

Optional local server
  -> static files
  -> /api/config, /api/health
  -> local faucet
  -> local signer CLI helpers
  -> local/admin auditor helpers
```

DApp은 사용자 wallet privacy flow를 서버로 보내지 않습니다. `deposit`, `transfer`, `withdraw`, `scan`, `user disclosure decode`, `broadcast`, `wait`는 브라우저 ClairveilJS가 처리합니다.

서버는 로컬 테스트 모드에서만 권한성 helper를 제공합니다. Public node mode에서는 local signer/faucet/admin route가 숨겨지고 403으로 막힙니다.

## DApp이 사용하는 엔드포인트

### Optional DApp server endpoints

이 엔드포인트들은 `server.js`가 켜져 있을 때만 있습니다. Public node 환경에서는 local helper 기능 없이 static DApp + ClairveilJS만으로 wallet privacy flow를 수행할 수 있습니다.

| Endpoint | Mode | 용도 |
| --- | --- | --- |
| `GET /api/config` | all | server-backed config와 chain profile 전달 |
| `GET /api/health` | all | local node 상태, tree/audit config, local accounts 확인 |
| `POST /api/local-signers/ensure` | local only | alice/bob/auditor 등 local signer 생성 |
| `GET /api/wallet/:name/show-address` | local only | local signer의 transparent/shielded 주소 조회 |
| `GET /api/wallet/:name/notes` | local only | local signer note scan |
| `POST /api/faucet` | local only | alice/dev account에서 연결된 wallet으로 faucet 송금 |
| `POST /api/deposit` | local only | local CLI signer deposit 테스트 |
| `GET /api/auditor/test-scalar` | local/admin only | 테스트 auditor scalar 조회 |
| `POST /api/auditor/decode` | local/admin only | audit disclosure private scalar로 disclosure decode |
| `POST /v1/prover/deposit` | local only | `{CLAIRVEIL_COSMOS_DEPOSIT_PROVER_URL}/v1/prover/deposit`으로 보내고 미설정 시 `CLAIRVEIL_PROVER_URL`을 쓰는 Core v0.4.0 canonical proxy |
| `POST /v1/prover/deposit-legacy` | local only | 명시적으로 설정한 EVM/product provider를 위한 `CLAIRVEIL_DEPOSIT_PROOF_URL` exact legacy proxy |
| `POST /v1/prover/transfer` / `withdraw` | local only | transfer/withdraw prover same-origin proxy |

내장 prover proxy는 public prover gateway가 아니라 제한된 로컬 개발 helper입니다. Local-test mode와 명시적인 `CLAIRVEIL_PROVER_PROXY_ENABLED=1`이 모두 필요하며, 항상 direct loopback caller만 허용하고 `application/json`만 받으며 cross-origin 권한을 제공하지 않습니다. Redirect를 거부하고 JSON response의 크기와 schema를 검증하며 client별 요청률과 process 전체 동시 요청 수도 제한합니다. Public mode는 이 proxy flag를 거부합니다. Public Cosmos 배포는 reviewed exact Cosmos override가 없는 한 `CLAIRVEIL_PUBLIC_PROVER_URL`의 canonical deposit route를 사용합니다. EVM/product-specific 배포는 별도 exact deposit URL을 설정할 수 있습니다. 모든 remote prover boundary에는 검토된 인증, rate/quota, metadata-only logging, retention 정책이 필요합니다.

### Browser ClairveilJS high-level calls

Cosmos/EVM 모두 로컬 audit decode에는 체인의 `audit_config` 공개키와 일치하는 disclosure 공개키가 파생되는 `auditor` 키가 필요합니다. 무관한 새 키로는 기존 disclosure를 복호화할 수 없습니다. 기본값은 local signer home과 keyring backend이며, 필요하면 `auditor`가 있는 별도 일회성 keyring home을 `CLAIRVEIL_AUDITOR_HOME`으로 지정합니다. 예를 들어 맞는 테스트 키가 이미 다른 이름으로 있어 키링이 동일 주소 중복 등록을 거부할 때 사용할 수 있습니다. 설정 변경 후 샘플 서버를 재시작하고 test-scalar 응답의 `matches_audit_config=true`를 확인한 뒤 Decode를 테스트합니다. 체인의 audit 설정은 변경하지 않으며 기존 local/admin 제한도 유지합니다. 운영 custody 키는 이 테스트 helper에 가져오지 마세요.

DApp UI는 privacy 준비 로직을 직접 구현하지 않고 `clairveiljs/browser-dapp`의 high-level API를 호출합니다. 아래 call들이 선택된 chain profile의 REST/RPC/prover/wallet API를 사용합니다.

| ClairveilJS call | 사용하는 네트워크/API |
| --- | --- |
| `health()` | RPC `/status`, REST `/tree_state`, REST `/audit_config` |
| `getBalances(address)` | REST `/cosmos/bank/v1beta1/balances/{address}` |
| `buildBankSendSignDoc(...)` | REST account info, Keplr `signDirect` |
| `evmNativeSendTransaction(...)` | MetaMask 또는 Keplr EVM `eth_sendTransaction` |
| `prepareDeposit(...)` | note material 생성. Cosmos는 `proverUrl`, exact canonical override 또는 injected provider에서 proof를 받고, EVM은 explicit provider contract를 유지한 뒤 Cosmos sign doc 또는 EVM precompile tx 생성 |
| `scanWalletNotes(...)` | typed `privacy_scan`, DApp AES-GCM encrypted note store에 전체 cursor 저장, batch nullifier status 갱신 |
| `prepareTransfer(...)` | note scan, planner, audit config, prover `/v1/prover/transfer`, disclosure payload, Cosmos sign doc 또는 EVM precompile tx 생성 |
| `prepareWithdraw(...)` | note scan, planner, prover `/v1/prover/withdraw`, Cosmos sign doc 또는 EVM precompile tx 생성 |
| `prepareRelayWithdraw(...)` | chain/recipient/expiry에 결합된 relayer payload 생성; EVM은 relayer가 재구성하거나 byte 단위로 검증할 candidate transaction도 반환 |
| `signDirectAndBroadcast(...)` | prepared note reservation lifecycle을 유지하며 Cosmos tx 서명/broadcast/wait |
| `waitForEvmTransaction(...)` | EVM receipt wait |
| `sendEvmTransaction(...)` | configured EVM RPC와 연결된 wallet network를 재검증한 뒤 SDK를 통해 제출 |
| `assertProtocolPreflight(...)` / `queryReserve(...)` | circuit/asset config와 reserve invariant 검증 |
| `fetchPrivacyEvents(...)` | REST privacy event feed 조회 |
| `fetchBlockEvents(...)` | RPC tx search 기반 block/event 조회 |
| `fetchAuditableTransfers(...)` | REST privacy events 중 audit 가능한 transfer 목록 조회 |
| `decodeUserDisclosure(...)` | tx/event disclosure payload 조회 후 wallet privacy material로 decode |
| `decodeSelfViewDisclosure(...)` | 송신 wallet이 sender self-view payload를 decode |

### ClairveilJS browser client -> Cosmos REST/RPC endpoints

선택한 chain profile의 `rest`와 `rpc`를 사용합니다.

| Endpoint | 용도 |
| --- | --- |
| RPC `/status` | node health와 최종 확인 및 v0.3.1 expiry binding용 authoritative latest block time/height |
| RPC `/tx_search` | Event Block / tx inclusion lookup |
| REST `/cosmos/auth/v1beta1/account_info/{address}` | sign doc account number/sequence |
| REST `/cosmos/bank/v1beta1/balances/{address}` | transparent balance |
| REST `/clairveil/privacy/v1/tree_state` | Merkle tree state |
| REST `/clairveil/privacy/v1/privacy_scan` | `(height, global_sequence, output_index)` cursor를 사용하는 typed v2 note scan |
| REST `/clairveil/privacy/v1/events` | 이벤트 표시와 disclosure 조회 |
| REST `/clairveil/privacy/v1/commitment/{commitment_hex}` | commitment metadata |
| REST `POST /clairveil/privacy/v1/nullifiers` | 최대 1,000개 batch nullifier status |
| REST `/clairveil/privacy/v1/commitment_paths` | exact-root Merkle witness snapshot |
| REST `/clairveil/privacy/v1/reserve/{denom}` | escrow reserve invariant |
| REST `/clairveil/privacy/v1/assets/by_denom/{denom}` | canonical asset binding |
| REST `/clairveil/privacy/v1/audit_config` | audit master pubkey |
| REST `/clairveil/privacy/v1/disclosure_config` | disclosure config |
| REST `/clairveil/privacy/v1/circuit_config` | circuit config |

Cosmos transaction broadcast는 ClairveilJS가 CosmJS/CometBFT RPC를 통해 처리합니다.

### ClairveilJS browser client -> Prover endpoints

Transfer/withdraw는 선택한 profile의 `proverUrl`을 사용합니다. Cosmos에서 ClairveilJS는 path prefix를 보존하면서 같은 base URL에 `/v1/prover/deposit`을 붙입니다. Cosmos `depositProofUrl`은 선택적인 exact canonical override입니다. EVM은 기존처럼 explicit legacy deposit provider 또는 URL이 필요하며 SDK가 `proverUrl`에서 EVM deposit endpoint를 파생하지 않습니다.

| Endpoint | 용도 |
| --- | --- |
| `POST /v1/prover/transfer` | transfer proof 생성 |
| `POST /v1/prover/withdraw` | withdraw proof 생성 |
| `POST {proverUrl}/v1/prover/deposit` | Core v0.4.0 canonical Cosmos deposit request/response |
| exact Cosmos `depositProofUrl` | 선택적인 canonical V1 endpoint override |
| exact EVM `depositProofUrl` 또는 injected provider | 기존 EVM/product-specific deposit contract |

Canonical Cosmos request는 versioned compressed receiver key, amount, asset ID, randomness, note commitment만 포함합니다. Response는 JSON과 `Cache-Control: no-store`, nested V1 proof metadata, request와 같은 commitment, canonical 164-byte lowercase BN254 proof를 제공해야 합니다. Redirect, 잘못된 header/envelope, commitment mismatch, non-canonical proof는 fail closed합니다. Cancel은 browser wait만 끝내며 이미 실행 중인 remote solver의 중단을 증명하지 않습니다. Client는 private witness를 두 번째 prover로 자동 failover하지 않습니다.

Cosmos Deposit은 canonical injected provider, exact canonical `depositProofUrl`, 호환 `proverAdapter.proveDeposit`, 또는 `proverUrl` 중 하나가 있으면 사용할 수 있습니다. EVM Deposit은 explicit legacy provider 또는 exact URL 없이는 비활성화됩니다.

### Browser wallet APIs -> Keplr (Cosmos)

Cosmos profile에서만 사용합니다.

| API | 용도 |
| --- | --- |
| `experimentalSuggestChain(chainInfo)` | chain 등록/제안 |
| `getKey(chainId)` | account/pubkey 조회 |
| `signArbitrary(chainId, address, message)` | Clairveil root message 서명 |
| `signDirect(chainId, address, signDoc)` | bank/privacy tx 서명 |

### Browser wallet APIs -> MetaMask / Keplr (EVM)

EVM 프로필은 `transport`를 `"evm"`으로, `wallet`을 `"metamask"` 또는 `"keplr"`로 설정합니다. `keplrChainInfo` 등 Cosmos 전용 필드는 생략합니다.

| API | 용도 |
| --- | --- |
| `eth_chainId` | 현재 EVM chain 확인 |
| `wallet_switchEthereumChain` | 설정된 EVM chain으로 전환 |
| `wallet_addEthereumChain` | 필요한 경우 chain 추가 |
| `eth_requestAccounts` | account 연결 |
| `eth_accounts` | 서명 요청 전후에 연결 계정 확인 |
| `personal_sign` | Clairveil root message 서명 |
| `eth_estimateGas` | 지갑 승인 전 가스 추정 |
| `eth_sendTransaction` | public send / privacy precompile tx 전송 |
| `eth_getTransactionReceipt` | tx receipt wait |

## 체인 추가 방법

### Static/public DApp

Static chain profile은 `/api/health`를 사용할 수 없을 때 browser가 실제로 읽는 `public/dapp-config.json`에 추가합니다. 현재 commit된 static 기본값은 Cosmos/Keplr profile만 노출합니다. 정적 배포에서 EVM을 표시하려면 그 파일에 완전한 EVM profile을 추가하세요. Server-backed mode에서는 browser가 `/api/health`에 포함된 config를 사용합니다. `/api/config`은 진단용으로 같은 bare Web client config를 반환하지만 bootstrap source는 아니며, production verifier는 두 config payload가 다르면 배포를 거부합니다.

아래는 필드를 설명하기 위한 JavaScript 예시입니다. 정적 호스팅에서는 대응하는 object를 `public/dapp-config.json`의 `chainProfiles`에 JSON 문법으로 넣으세요(따옴표로 감싼 key, `const`/`export`/주석/변수 참조 제외). `activeChainProfileId`도 JSON에서 설정합니다. 아래 Cosmos의 `keplrChainInfo(...)`는 `public/dapp-config.js` 내부 helper를 보여주는 것이므로 JSON에는 기존 파일처럼 완성된 wallet metadata object를 넣으세요. Source 예시만 수정해서는 runtime artifact가 바뀌지 않습니다.

Cosmos 예시:

```js
const myCosmosProfile = {
  id: "my-cosmos",
  label: "My Cosmos Privacy Chain",
  chainName: "My Cosmos Privacy Chain",
  transport: "cosmos",
  wallet: "keplr",
  chainId: "my-chain-1",
  rpc: "https://rpc.example.com",
  rest: "https://rest.example.com",
  restEndpoints: ["https://rest.example.com", "https://rest-backup.example.com"],
  proverUrl: "https://prover.example.com",
  accountPrefix: "my",
  shieldedPrefix: "mys",
  denom: "umy",
  displayDenom: "MY",
  coinDecimals: 18,
  keplrCoinType: 118,
  gasPriceStep: { low: 1, average: 1, high: 1 }
};
myCosmosProfile.keplrChainInfo = keplrChainInfo({
  chainId: myCosmosProfile.chainId,
  chainName: myCosmosProfile.chainName,
  rpc: myCosmosProfile.rpc,
  rest: myCosmosProfile.rest,
  accountPrefix: myCosmosProfile.accountPrefix,
  displayDenom: myCosmosProfile.displayDenom,
  denom: myCosmosProfile.denom,
  coinDecimals: myCosmosProfile.coinDecimals,
  gasPriceStep: myCosmosProfile.gasPriceStep
});
```

EVM 예시:

```js
const myEvmProfile = {
  id: "my-evm",
  label: "My EVM Privacy Chain",
  chainName: "My EVM Privacy Chain",
  transport: "evm",
  wallet: "metamask",
  chainId: "my-evm-host-1",
  rpc: "https://cosmos-rpc.example.com",
  rest: "https://cosmos-rest.example.com",
  restEndpoints: ["https://cosmos-rest.example.com", "https://cosmos-rest-backup.example.com"],
  proverUrl: "https://prover.example.com",
  depositProofUrl: "https://evm-deposit-proof.example.com/v1/prove",
  accountPrefix: "my",
  shieldedPrefix: "mys",
  denom: "umy",
  displayDenom: "MY",
  coinDecimals: 18,
  evmRpc: "https://evm-rpc.example.com",
  evmChainId: "0x1234",
  evmChainName: "My EVM Privacy Chain",
  evmPrivacyPrecompileAddress: "0x100000000000000000000000000000000000000b",
  evmDepositMode: "payable-exact-value",
  evmNativeDenom: "umy",
  evmGasLimit: "0x989680",
  evmSendGasLimit: "0x5208"
};
```

그 다음:

```js
export const defaultDappConfig = {
  // ...
  activeChainProfileId: myCosmosProfile.id,
  chainProfiles: [clairveilProfile, myCosmosProfile, myEvmProfile]
};
```

### Local server-backed DApp

로컬 테스트 서버를 쓰는 경우 `server.js`의 `dappChainProfiles()`가 `/api/config`로 profile을 내려줍니다. 환경 변수로 기본 profile 값을 바꿀 수 있습니다.

`server.js`에는 로컬 기본값이 들어 있어서 env 파일 없이도 `npm start`가 동작합니다. 로컬 node, prover, chain profile, LAN helper 설정을 바꾸고 싶을 때는 `.env.example`을 기준으로 `.env`를 만들어 shell env로 로드하세요.

```bash
cd /path/to/clairveil-samples
cp .env.example .env
set -a; source .env; set +a
npm start
```

주요 환경 변수:

| 변수 | 용도 |
| --- | --- |
| `CLAIRVEIL_DAPP_HOST` / `CLAIRVEIL_DAPP_PORT` | DApp server bind 주소와 포트. 기본은 loopback이며 LAN 노출은 host를 명시적으로 override해야 함 |
| `CLAIRVEIL_CHAIN_PROXY_ENABLED` | 로컬 테스트 모드에서 `1`로 켜면 고정된 loopback Cosmos REST/RPC를 웹과 동일 origin의 `/chain-rest`·`/chain-rpc`로 제공합니다. `127.0.0.1` bind와 loopback upstream이 필요하며 명시적 browser endpoint override가 없으면 이 경로를 사용합니다. |
| `CLAIRVEIL_DAPP_LOCAL_TEST_MODE` | `1`이면 local helper 활성화, `0`이면 public node mode |
| `CLAIRVEIL_DAPP_PUBLIC_ORIGIN` | Public-node mode에서 필수인 정확한 HTTPS browser origin |
| `CLAIRVEIL_HOME` / `CHAIN_ID` / `CLAIRVEILD_BIN` | local node home, chain id, CLI binary |
| `CLAIRVEIL_RPC` | 서버가 붙는 Cosmos/CometBFT RPC |
| `CLAIRVEIL_REST` | 서버가 붙는 Cosmos REST |
| `CLAIRVEIL_PUBLIC_RPC` | 브라우저/Keplr에 노출할 RPC |
| `CLAIRVEIL_PUBLIC_REST` | 브라우저/Keplr에 노출할 REST |
| `CLAIRVEIL_PUBLIC_REST_ENDPOINTS` | 공통 browser REST failover용 comma-separated endpoint set |
| `CLAIRVEIL_COSMOS_RPC` / `CLAIRVEIL_COSMOS_REST` | 공통 public endpoint보다 우선하는 Cosmos profile browser endpoint |
| `CLAIRVEIL_COSMOS_CHAIN_NAME` / `CLAIRVEIL_COSMOS_LABEL` | Keplr에 표시할 Cosmos chain 이름과 선택적인 DApp selector label. label이 비어 있으면 chain 이름을 상속 |
| `CLAIRVEIL_COSMOS_CHAIN_ID` / `CLAIRVEIL_COSMOS_ACCOUNT_PREFIX` / `CLAIRVEIL_COSMOS_SHIELDED_PREFIX` | Cosmos 활성 시 browser profile과 server local signer/client가 함께 사용하는 identity override. 비어 있으면 `CHAIN_ID`와 공통 prefix를 상속 |
| `CLAIRVEIL_COSMOS_COIN_TYPE` / `CLAIRVEIL_KEPLR_COIN_TYPE` | Cosmos BIP-44 coin type. 앞의 변수를 우선하고 `CLAIRVEIL_KEPLR_COIN_TYPE`은 호환 alias로 유지 |
| `CLAIRVEIL_COSMOS_REST_ENDPOINTS` / `CLAIRVEIL_EVM_HOST_REST_ENDPOINTS` | 공통 failover set보다 우선하는 profile별 REST endpoint set |
| `CLAIRVEIL_PROVER_URL` | prover URL |
| `CLAIRVEIL_PUBLIC_PROVER_URL` | 브라우저에 노출할 prover URL |
| `CLAIRVEIL_DEPOSIT_PROOF_URL` / `CLAIRVEIL_PUBLIC_DEPOSIT_PROOF_URL` | EVM/product-specific 경로에서 사용하는 legacy server/browser exact DepositCircuit endpoint; Cosmos 기본값으로 사용하지 않음 |
| `CLAIRVEIL_COSMOS_DEPOSIT_PROOF_URL` | 선택적 exact canonical Cosmos V1 override. 생략하면 `proverUrl`에서 `/v1/prover/deposit`을 파생 |
| `CLAIRVEIL_EVM_DEPOSIT_PROOF_URL` | exact EVM/product-specific deposit proof endpoint |
| `CLAIRVEIL_PROVER_PROXY_ENABLED` | local-test mode에서만 bounded proxy를 명시적으로 활성화하며 public-node mode에서는 거부 |
| `CLAIRVEIL_COSMOS_DEPOSIT_PROVER_URL` | local proxy가 사용하는 선택적 server-only canonical Cosmos deposit prover base. Browser endpoint로 emit하지 않음 |
| `CLAIRVEIL_PROVER_PROXY_RATE_LIMIT_WINDOW_MS` / `CLAIRVEIL_PROVER_PROXY_RATE_LIMIT_MAX` / `CLAIRVEIL_PROVER_PROXY_MAX_IN_FLIGHT` | local proxy 요청률과 동시 요청 수 상한 |
| `CLAIRVEIL_PROVER_PROXY_MAX_REQUEST_BYTES` / `CLAIRVEIL_PROVER_PROXY_MAX_RESPONSE_BYTES` | 양수인 local proxy request/response byte 상한. Request 기본값은 `8388608`(8 MiB)이며 raw wire body와 gzip 해제 body에 각각 독립적으로 적용 |
| `CLAIRVEIL_DAPP_UPSTREAM_TIMEOUT_MS` / `CLAIRVEIL_DAPP_UPSTREAM_MAX_RESPONSE_BYTES` | server-side health/read query의 timeout 및 JSON response 크기 상한 |
| `CLAIRVEIL_DAPP_HEALTH_MAX_IN_FLIGHT` | process 전체 `/api/health` admission 상한이며 초과 요청에는 typed `503` 반환 |
| `CLAIRVEIL_DENOM` / `CLAIRVEIL_DISPLAY_DENOM` / `CLAIRVEIL_COIN_DECIMALS` | 공통 coin metadata fallback |
| `CLAIRVEIL_COSMOS_DISPLAY_DENOM` / `CLAIRVEIL_COSMOS_COIN_DECIMALS` | Cosmos display metadata override. 비어 있거나 없으면 공통 metadata를 상속 |
| `CLAIRVEIL_COSMOS_DENOM` / `CLAIRVEIL_EVM_DENOM` / `CLAIRVEIL_EVM_NATIVE_DENOM` | Transport별 minimal denom. Active transport 값이 `CLAIRVEIL_DENOM`보다 우선하며 EVM은 공통값 전에 native denom을 fallback으로 사용 |
| `CLAIRVEIL_ACCOUNT_PREFIX` | transparent account prefix |
| `CLAIRVEIL_SHIELDED_PREFIX` | shielded address prefix |
| `CLAIRVEIL_EVM_RPC` | EVM JSON-RPC |
| `CLAIRVEIL_EVM_CHAIN_ID` | EVM chain id, hex/decimal 가능 |
| `CLAIRVEIL_EVM_PRIVACY_PRECOMPILE` | EVM privacy precompile address |
| `CLAIRVEIL_EVM_DEPOSIT_MODE` / `CLAIRVEIL_EVM_NATIVE_DENOM` | `nonpayable` 또는 0.3.1 `payable-exact-value` deposit binding |
| `CLAIRVEIL_LOCAL_SIGNER_BIN` / `CLAIRVEIL_LOCAL_SIGNER_HOME` | Cosmos와 EVM에서 공통으로 사용하는 로컬 서명자 실행 파일과 홈 디렉터리입니다. |
| `CLAIRVEIL_LOCAL_SIGNER_KEYRING` | 계정 목록, 주소·노트 조회, 입금에 공통으로 적용합니다. 기본값은 `test`입니다. Cosmos는 `test` 키링에서만 서명자 홈의 `init-out` 계정 파일을 읽습니다. |
| `CLAIRVEIL_EVM_LOCAL_SIGNER_CWD` | 로컬 EVM 서명자의 작업 디렉터리입니다. 기본값은 Core 저장소 경로입니다. |
| `CLAIRVEIL_EVM_PRIVACY_ACCOUNT_PREFIX` / `CLAIRVEIL_EVM_SHIELDED_PREFIX` | 마루 EVM은 `maroo` / `clairs`로 설정합니다. 로컬 서명자는 `marood`의 `show-address`, `list-notes`, `deposit`에 `--privacy-derivation personal-sign-v1`을 전달합니다. |
| `CLAIRVEIL_DAPP_ALLOW_LAN_SIGNING` / `CLAIRVEIL_DAPP_ALLOW_LAN_ADMIN` | local signing/admin helper를 LAN에 노출할 때만 명시적으로 `1`. 내장 prover proxy는 항상 loopback-only |

Signer를 변경하는 local helper route는 DApp 요청 origin과 `Origin`이 정확히
같은 `application/json` POST만 허용합니다. LAN signing을 켜도 이 same-origin
조건은 완화되지 않으므로 해당 LAN origin으로 DApp을 열고 browser가 요청하게
해야 합니다.

## 호환 조건

### Cosmos 호환

Cosmos profile은 아래 조건을 만족해야 합니다.

- Clairveil privacy module이 chain에 포함되어 있어야 합니다.
- REST query가 `/clairveil/privacy/v1/*` 경로를 제공합니다.
- tx type이 `/clairveil.privacy.v1.MsgDeposit`, `/clairveil.privacy.v1.MsgTransfer`, `/clairveil.privacy.v1.MsgWithdraw`와 호환됩니다.
- account prefix, shielded prefix, denom, decimals가 profile과 일치해야 합니다.
- Keplr `signDirect`로 protobuf sign doc을 서명할 수 있어야 합니다.
- 브라우저에서 REST/RPC/prover에 접근할 수 있도록 CORS가 열려 있어야 합니다.
- `proverUrl`의 Core v0.4.0 canonical `POST /v1/prover/deposit` 또는 별도로 검토한 canonical override/provider를 지원해야 합니다.
- typed `privacy_scan`, batch nullifier, asset, reserve, exact-root commitment-path query를 지원해야 합니다.

### EVM 호환

EVM profile은 아래 조건을 만족해야 합니다.

- 선택한 EVM 지갑에서 JSON-RPC에 접근할 수 있어야 합니다.
- Host chain 쪽 Cosmos REST/RPC가 Clairveil privacy event/query surface를 제공해야 합니다.
- EVM privacy precompile ABI가 ClairveilJS의 `IPrivacy` ABI와 호환되어야 합니다.
- Profile의 `evmPrivacyPrecompileAddress`가 target chain이 공개한 fixed precompile address와 일치해야 합니다.
- EVM-derived identity material에 사용할 Clairveil privacy account prefix가 chain과 일치해야 합니다.
- Prover가 `/v1/prover/transfer`, `/v1/prover/withdraw` contract를 지원해야 합니다.
- `evmDepositMode`를 명시해야 합니다. `payable-exact-value`이면 `evmNativeDenom === denom`이어야 minimal-unit amount가 `msg.value`와 정확히 결합됩니다.

현재 DApp은 임의의 EVM privacy ABI shape를 지원하지 않습니다. EVM Clairveil 지원 chain은 같은 privacy precompile ABI와 payload semantics를 사용해야 합니다.

## 기존 예제의 Privacy flow

이 절은 별도 예제인 `public/app.js`의 동작을 설명합니다. 현재 커스터디 페이지는 커스터디에서 승인한 주소를 사용합니다. 커스터디의 개인 키는 선택한 체인 지갑이나 로컬 CLI 파생 모드와 독립적입니다.

별도 EVM 예제는 SDK의 `client.signEvmPrivacyRoot({ provider, account })`를 사용합니다. 모든 EVM 프로필에서 `personal-sign-v1`으로 차폐 주소를 파생하고 주소별로 암호화된 노트 캐시를 구분합니다.

### Setup Clairveil

1. Wallet address와 transparent pubkey를 준비합니다.
2. Clairveil root message를 만듭니다.
3. EVM 프로필은 `personal_sign`으로 루트 메시지에 서명합니다. 마루 외의 Cosmos 프로필에서만 Keplr `signArbitrary`를 사용합니다. Wallet은 root signature를 내부에서 생성하지만 그 signature를 페이지에 반환합니다.
4. 페이지에서 실행되는 ClairveilJS가 반환된 root signature로 `RootSeed`와 spend/view/disclosure private key material을 파생합니다. 따라서 이 값들은 페이지 JavaScript memory에 존재하며 wallet plugin 또는 Snap 내부에 격리되지 않습니다.
5. shielded address와 disclosure pubkey를 계산한 뒤 v0.3.1 protocol preflight와 최초 note sync를 완료합니다. 설정한 REST endpoint 변경, scan cursor block-height rollback, encrypted cache backup/reset 복구를 UI에서 제공합니다. Preflight와 전체 sync가 끝나기 전에는 value-moving privacy action이 비활성화됩니다.

### Deposit

1. DApp은 transparent balance를 새로 조회하고 amount와 gas fee budget을 proof 작업 전에 확인합니다.
2. ClairveilJS가 note, commitment, encrypted note를 만듭니다.
3. 별도 DepositCircuit provider에서 proof를 받고 protocol preflight를 실행합니다.
4. Cosmos면 `MsgDeposit` sign doc을 만들고 Keplr가 최종 fee를 확인·조정한 뒤 서명합니다.
5. EVM이면 privacy precompile calldata를 만들고 선택한 지갑이 트랜잭션을 전송합니다. `payable-exact-value`에서는 amount를 tx `value`에 정확히 결합합니다.
6. Wallet 승인 전에는 prepared network fee 또는 wallet-side fee estimate를 표시하고, 포함 후에는 체인의 실제 fee 차감 증거로 확정한 fee로 바꿉니다. Cosmos는 `AuthInfo`의 선언값이 아니라 ante-handler의 `tx.fee` 또는 fee `coin_spent` event를 사용하므로 fee를 걷지 않는 localnet은 `Actual 0uclair`로 표시합니다. Tx 포함 여부와 로컬 note 복구 상태는 따로 표시합니다. Cosmos는 prepared commitment와 encrypted note가 tx event에 정확히 있는지 먼저 검증하고, 두 transport 모두 encrypted cache에서 commitment가 발견되어야 복구 완료로 표시합니다.

### Transfer

1. ClairveilJS가 events를 scan해서 spendable notes를 찾습니다.
2. 요청 금액에 맞는 note planning을 수행합니다.
3. 필요한 경우 self transaction step을 반환합니다.
4. Final transfer 단계에서 prover payload를 만들고 prover에 proof를 요청합니다.
5. Disclosure mode에 따라 user disclosure payload를 만듭니다.
6. Cosmos sign doc 또는 EVM precompile tx를 준비합니다.

Prepared payload 이후의 최종 확인에는 authoritative chain time으로 계산한 chain ID/만료 시각, recipient, amount, sender shielded address로 돌아오는 exact change effect, disclosure plane, self-view 설정이 표시됩니다. 이 화면에서 취소하면 local proof를 폐기하고 prepared reservation을 replan-required로 전환합니다. Self-view는 기본 활성화이며 명시적으로 끌 수 있지만, 이 경우 보낸 내역 복구가 제한될 수 있다는 경고가 표시됩니다. Reservation에 묶인 Cosmos transfer/withdraw 문서는 `ProofReady`가 정확한 `TxBody + AuthInfo`를 bind하므로 DApp이 Keplr에 준비된 fee와 memo를 유지하도록 요청합니다. Input note를 reserve하지 않는 deposit은 계속 wallet fee 편집을 허용합니다.

### Withdraw

1. ClairveilJS가 spendable notes를 scan합니다.
2. withdraw 가능한 note를 planning합니다.
3. 필요하면 helper/self transaction step을 안내합니다.
4. prover payload와 proof를 준비합니다.
5. Cosmos `MsgWithdraw` 또는 EVM precompile tx를 준비합니다.

결과 화면은 nullifier spent evidence와 bound transparent receive evidence를 별도로 표시하며 둘 다 reconcile된 뒤에만 성공으로 표시합니다.

`Relay handoff` mode는 브로드캐스트하지 않고 immutable relay payload를 JSON으로 만듭니다. 내보내는 envelope는 0.3.1의 `schema_version`, `handoff_version`, request, payload 네 layer를 모두 `v2`로 고정합니다. 실제 전달은 product-defined trusted relayer transport가 담당해야 하며, EVM relayer는 candidate transaction을 그대로 신뢰하지 말고 payload에서 재구성하거나 byte-for-byte 검증해야 합니다. DApp은 JSON을 화면에 노출하기 전에 prepared reservation에 relay handoff를 기록합니다.

Transfer/withdraw prepare는 wallet privacy material에서 파생한 키로 AES-GCM 암호화한 IndexedDB + Web Locks 기반 ClairveilJS note reservation manager를 사용합니다. Cosmos/EVM submit에도 같은 manager와 prepared reservation을 전달합니다. 예약된 note는 화면에 표시하고 plan 가능 잔액에서 제외하지만, 관계없는 미예약 note는 새 plan에 계속 사용할 수 있습니다. Reservation recovery panel은 연결된 input을 operation별로 묶고 broadcast 시도나 relay handoff 기록이 없는 경우에만 `Discard proof & unlock notes`을 제공합니다. 최신 authoritative note scan에서 모든 reserved nullifier가 명시적으로 unspent인지 확인하고 wallet owner에게 proof 폐기 승인을 받습니다. 현재 tab이 소유한 live `ProofReady` lease는 `ReplanRequired`로 이동하고, 만료된 preparation은 먼저 `ManualReview`로 격리한 뒤 owner-approved resolution을 기록합니다. 동일 chain ID로 localnet을 fresh genesis로 다시 시작한 경우에는 이전 nullifier를 새 chain에서 조회할 수 없습니다. Local-test mode에서만 full scan이 비어 있고 reserve, total deposit, total withdraw가 모두 0이며 모든 active reservation에 broadcast/relay evidence가 없을 때 wallet owner의 별도 승인으로 이전-genesis encrypted reservation state를 초기화합니다. Receipt polling timeout은 실패가 아니라 `Unknown`으로 표시합니다. `Reconcile`은 tx hash를 먼저 확인하고 포함된 Cosmos `MsgWithdraw` 전체 또는 EVM target/calldata/value/chain ID를 암호화된 handoff와 결합한 뒤에만 nullifier scan을 수행합니다. 성공한 bound transaction 없이 nullifier만 spent이면 operation-level `ManualReview`로 영속화해 대체 withdraw를 차단합니다. Spent transfer evidence는 authoritative 포함 height부터 event를 끝까지 pagination해 tx hash와 nullifier를 함께 확인합니다. 조회 실패나 binding 불일치는 reservation을 그대로 잠급니다. `tx absent/failed`와 `nullifier unspent`가 특정 height에서 모두 명시적으로 확인된 경우에만 새 plan을 허용합니다.

Same-origin local relayer도 nullifier preflight를 다시 수행하고 canonical payload nullifier 각각을 process 안에서 원자적으로 잠급니다. 같은 payload의 동시 요청이나 replay는 한 번의 제출 결과를 공유하고, 하나라도 겹치는 다른 payload는 거부합니다. 같은 signer account를 쓰는 faucet, local deposit, relay broadcast도 하나의 account-sequence/nonce queue를 공유합니다. Cosmos가 nonzero CheckTx를 명시적으로 반환한 경우에는 node 접수 거부가 확정됐으므로 이 process-local submission gate만 해제합니다. Broadcaster가 유효한 exact tx hash를 반환한 뒤 timeout, disconnect, malformed status가 발생하면 그 hash를 account fence와 함께 유지하며, 이후 signer 요청이 authoritative Cosmos tx query 또는 EVM receipt query로 해당 transaction을 찾은 경우에만 fence를 해제합니다. Indexed Cosmos tx의 execution code 또는 EVM receipt status가 canonical하지 않으면 exact hash와 함께 `included=true`, `pending=false`, `unknown=true`, `failed=null`로 반환하며 success로 cache하거나 표시하지 않습니다. CLI가 유효한 hash를 반환하기 전에 실패하면 process-local gate는 fail-closed 상태를 유지하지만 exact-hash reconciliation은 불가능하며, 이런 identifier 없는 post-boundary 결과는 자동 retry 대상이 아닙니다. Browser의 durable reservation은 기존 reconciliation 정책을 그대로 따릅니다.

EVM public send/deposit의 미확정 tx hash와 status는 reload 후에도 복원되어 reconcile 전 중복 전송을 차단합니다. EVM deposit preflight는 host-chain bank endpoint에서 대상 asset 잔액을, `eth_getBalance`에서 native gas 잔액을 따로 조회하므로 `denom`과 `evmNativeDenom`이 다른 profile은 두 잔액을 각각 충족해야 합니다. Relay handoff JSON, reservation ID, relayer tx hash, 결과 상태도 wallet-derived key로 암호화해 저장하고 `Setup Clairveil` 후 복원합니다. Authoritative block time으로 handoff 만료가 확인되고 모든 reserved nullifier가 unspent이면 wallet owner의 명시적 승인으로 `ManualReview -> ReplanRequired` 복구 후 새 payload를 준비할 수 있습니다.

Disclosure Review는 현재 event 외에도 임의 tx hash 또는 붙여넣은 `shielded_transfer` event JSON을 user/self-view/local-admin audit plane으로 decode할 수 있습니다. 검증된 report는 plane, policy, output index, commitment, digest, `verified=true`를 함께 표시합니다. Verification failure는 `verified=false`를 표시하고 plaintext를 화면에 노출하지 않습니다.

이 DApp은 note cache를 AES-GCM envelope로 browser `localStorage`에 저장합니다. 암호화 키는 wallet root signature material에서 HKDF로 파생하며 chain profile/account별로 분리됩니다. 복호화할 수 없는 cache는 fail-closed하며 reset 전에 encrypted backup을 내려받을 수 있습니다. 이 cache는 chain에서 다시 만들 수 있는 데이터이며 wallet key backup을 대신하지 않습니다.

별도 private Cosmos transaction fence가 손상되면 일반 transaction action은 계속 차단되고 public pending-state clear는 이 record를 건드리지 않습니다. `Reviewed privacy reset`은 Clairveil setup과 protocol preflight가 끝난 뒤에만 사용할 수 있습니다. Wallet owner는 다른 DApp tab을 닫고 정확한 chain/account의 Keplr activity와 explorer를 확인해 pending/submitted private transaction이 없음을 확인한 뒤 화면에 표시된 `RESET <chain-id> <account>` 문구를 정확히 입력해야 합니다. DApp은 account lock을 유지한 채 full typed scan을 수행하고 active reservation과 relay recovery가 모두 0인지 확인한 다음 exact encrypted reservation namespace만 초기화하며 exact private fence를 마지막에 삭제합니다. Scan, recovery, storage 단계가 하나라도 실패하면 fence를 fail-closed 상태로 유지합니다.

Transfer/withdraw proof 요청에는 `AbortSignal`이 전달됩니다. Modal에서 진행 중인 proof를 취소하고 같은 profile-pinned prover endpoint로 재시도할 수 있습니다. 만료 시각은 latest chain block time을 기준으로 계산하며 timestamp 조회에 실패하면 fail-closed합니다.

0.3.1의 one-proof batch API와 proxy path는 이 UI에서 의도적으로 노출하지 않습니다. Target chain, prover, scan recovery, wallet confirmation, downstream E2E를 함께 검증하기 전까지 `serverFeatures.batchTransfer`는 `false`로 유지하세요.

준비 실패는 broadcast 기록이 없어도 연결된 note를 `ManualReview`에 남길 수 있습니다. 기존 복구 카드에서 cache의 입력 note와 기록된 준비 실패 분류를 확인할 수 있으며, 과거에 저장되지 않은 원래 오류는 복원할 수 없습니다. `Discard proof & unlock notes`은 기존 체인 증거 확인 및 지갑 소유자의 proof 폐기 승인 절차를 사용합니다. Timeout·취소·cache의 미사용 표시만으로는 proof 단계 예약을 자동 해제하지 않습니다.

취소된 transfer/withdraw/relay 준비에서 완성된 결과가 반환되면, DApp은 로컬 proof와 제출용 데이터를 제거하고 proof 폐기·미제출 증거와 함께 `ManualReview`를 기록합니다. 지갑 소유자가 `Discard proof & unlock notes`에서 승인할 때까지 note 잠금을 유지합니다. 승인 전후에 체인을 scan하고 broadcast/handoff 기록 또는 소비됐거나 확인되지 않은 입력이 있으면 차단합니다. 선택한 작업에 묶인 예약만 원자적으로 `ReplanRequired`로 전환하며 다른 작업이나 note cache는 삭제하지 않습니다. Provider가 결과 없이 실패하면 원격 proof 삭제를 단정하지 않고 같은 명시적 복구 검토를 사용합니다. Timeout으로 자동 해제하지 않으며 저장 실패 시 잠금을 유지합니다. 지갑 제출 또는 relay handoff가 시작되면 proof 취소 버튼을 비활성화하며, 이미 제출된 거래나 외부로 전달된 payload를 철회하지는 못합니다.

### EVM deposit 확인과 복구

EVM private transfer/withdraw도 같은 account lock과 nonce preflight를 사용하며 SDK의 durable broadcast 경계에 들어가기 전에 확인합니다. SDK에는 준비한 transaction을 변경 없이 전달하고 실제 지갑 요청에 nonce를 명시합니다. 따라서 preflight 실패 시 새 broadcast attempt를 만들지 않습니다. 이 변경으로 기존 hashless `ManualReview` operation이 자동 복구되지는 않습니다. Account nonce가 증가했다는 사실만으로 실패한 지갑 요청과 해당 예약이 연결되지는 않으며, 0-value helper 입력도 복구 검증의 예외가 아닙니다.

EVM public send/deposit는 account lock 안에서 설정된 RPC의 latest/pending account nonce를 조회하고 pending nonce를 지갑 요청에 명시합니다. 명시된 nonce가 이미 사용됐거나 nonce preflight가 실패하면 지갑 호출 전에 중단하며 새 pending marker를 만들지 않습니다. 지갑의 오래된 nonce 사용을 줄이지만 다른 앱의 동시 제출까지 막지는 못합니다. 지갑 호출 이후에는 명시적 거절(`4001`)만 해당 hashless attempt를 자동 해제합니다. `nonce too low`는 이미 포함된 거래의 재시도 오류일 수도 있어 미확정 상태로 유지합니다. 기존 hashless attempt는 지갑 내역과 체인 거래를 확인한 뒤 `Clear unresolved wallet attempt`에서 표시된 send/deposit 요청을 확인하여 해제합니다. 확인한 요청만 지우며 다른 거래 기록과 note reservation은 유지하고, 거래 취소나 재전송은 하지 않습니다.

선택한 EVM 지갑을 열기 전에 SDK가 준비한 원본 deposit transaction(검증 metadata 포함), sender, 암호화 output 복구 필드를 chain/profile/account별 별도 AES-GCM store에 저장합니다. 공개 pending marker에는 불투명한 복구 record ID, attempt ID, tx hash/status만 기록하며 calldata나 note 데이터는 넣지 않습니다. 저장 실패 시 제출하지 않습니다. 같은 지갑을 연결하고 `Setup Clairveil`로 복구 record를 해제한 뒤 `Reconcile deposit tx`를 실행합니다. Reconcile은 거래를 재전송하지 않습니다.

제출 직후 확인과 Reconcile 모두 원본 transaction과 sender를 SDK에 전달합니다. SDK client에 별도 finality policy가 없다면 샘플은 canonical block 1회 confirmation을 명시적으로 사용합니다. 이는 포함 증거이며 되돌릴 수 없는 finality 보장은 아닙니다. Receipt가 없거나 identity/event/finality 검증이 실패하면 pending fence를 유지합니다. Deposit은 포함 확인만으로 완료되지 않으며 소유한 encrypted note 복구까지 완료해야 합니다. 거래 해시만으로 입금을 확정할 수 없습니다. 암호화된 원본 거래 준비 정보가 없거나 일치하지 않으면 대기 상태를 유지하고 재시도를 차단합니다. Note가 없으면 fence를 유지하고 `Reset & Rescan` 후 다시 reconcile합니다.

### Cosmos-EVM transfer 복구

Cosmos-EVM transfer에서는 지갑의 Ethereum tx hash와 host-chain privacy event의 tx hash가 다를 수 있습니다. 샘플은 profile에 설정된 host RPC/EVM RPC로 성공 receipt, 동일 canonical block과 host chain ID, Cosmos transaction 원문 해시·블록 포함 여부, 모호하지 않은 `ethereum_tx.ethereumTxHash` 연결을 검증합니다. Index의 privacy event가 포함된 원본 event와 정확히 일치할 때만 output commitment와 audit digest를 원래 EVM hash와 함께 SDK에 전달하여 준비 당시 reservation과 비교합니다. 높이만 같거나 index가 아직 없거나 여러 EVM 거래로 연결이 모호하거나 출력이 다르면 완료 처리하지 않습니다. 이 Cosmos-EVM 복구 경로에는 해당 host-chain endpoint와 hash 연결 event가 필요하며, 모든 EVM 체인에 존재한다고 가정하지 않습니다.

취소 여부를 확인하고 취소 버튼을 비활성화한 뒤, 지갑 제출 전에 reserved EVM operation의 원본 transaction과 sender를 chain/profile/account별 `evm-private` 암호화 복구 store에 저장합니다. Transfer reconciliation은 이 원본을 모든 reservation의 `tx_bytes_hash`와 대조하고 SDK의 transaction/privacy receipt/finality 검증을 다시 수행한 뒤, 실제 성공 receipt와 검증 결과를 output evidence에 함께 전달합니다. 검증 누락은 수신자가 잘못됐다는 증거가 아닙니다. 원본을 복구할 수 있는 기록은 **Note reservations → Reconcile**을 사용합니다. 원본을 저장하지 않은 과거 기록은 미해결로 유지하며, RPC calldata나 임의의 `true` flag로 누락된 검증을 대신하지 않습니다. Transfer 재전송이나 이미 소비된 note 잠금 해제는 하지 않습니다.

### Direct EVM withdraw 검증

사용자가 EVM 주소를 입력해도 withdraw payload의 recipient는 host chain의 bech32 주소입니다. 샘플은 사용자가 의도한 EVM 수신자를 설정된 account prefix로 변환하여 SDK의 `expectedRecipient`로 전달하며, 검증 대상 payload에서 기대값을 가져오지 않습니다. 다른 수신자와 잘못된 prefix는 계속 거부합니다. 제출 후 direct withdraw reconciliation은 암호화된 원본 요청으로 SDK 검증을 다시 수행하고, 설정된 contract의 유일한 `PrivacyWithdraw` receipt event에서 실제 수신자와 금액을 도출합니다. 입력 소비와 예약 증거가 모두 일치해야 operation이 성공합니다. 이 변경은 준비 실패로 남은 기존 예약을 해제하지 않습니다.

## Disclosure mode

| Mode | 설명 |
| --- | --- |
| `none` | user disclosure를 만들지 않습니다. Explorer/이벤트에서는 private payload만 보입니다. |
| `public` | 허용한 field를 public report로 이벤트에 남깁니다. 대상 pubkey가 필요 없습니다. |
| `recipient-encrypted` | 특정 disclosure pubkey 소유자만 허용 field를 decode할 수 있게 암호화합니다. |

### 내 disclosure pubkey로 테스트하는 흐름

1. Wallet을 연결하고 `Setup Clairveil`을 눌러 shielded address와 disclosure pubkey를 만듭니다.
2. Wallet Session 카드의 `Disclosure pubkey` 옆 `Copy` 버튼을 눌러 내 disclosure pubkey를 복사합니다.
3. `Transfer (Veiled Send)`에서 `Advanced`를 켭니다.
4. `Disclosure mode`를 `recipient-encrypted`로 선택합니다.
5. `Disclosure target`에 방금 복사한 내 disclosure pubkey를 붙여넣습니다.
6. 공개를 허용할 항목, 예를 들어 `Amount + asset`, `From shielded address`, `To shielded address`를 체크합니다.
7. transfer를 보낸 뒤 `Privacy Events`에서 해당 `shielded_transfer`를 선택합니다.
8. event detail의 `조회`를 누르면 내 wallet root signature에서 파생된 privacy material로 user disclosure가 decode됩니다.

다른 사람에게 보여주고 싶으면 그 사람의 disclosure pubkey를 받아서 `Disclosure target`에 넣어야 합니다. 주소만으로는 recipient-encrypted disclosure를 대신 만들 수 없습니다.

감사자용 audit disclosure는 chain `audit_config`의 audit master pubkey 대상으로 별도 생성됩니다. 이 DApp의 audit scalar 입력은 local/admin test 전용입니다.

## 실행

노드, transfer/withdraw prover, local 전용 DepositCircuit prover, DApp을 한 번에 띄워 로컬에서 테스트합니다. runner는 형제 `../clairveil` Core checkout을 사용합니다.

```bash
cd /path/to/clairveil-samples
npm run start:local
```

이미 `26657`, `1317`, `8080`, `8090`, `5173` 포트를 쓰고 있다면 기존 프로세스를 먼저 종료한 뒤 실행하세요. 종료는 이 터미널에서 `Ctrl+C`를 누르면 됩니다. runner는 example 전용 deposit prover를 `CLAIRVEIL_HOME` 아래에 build하고 `127.0.0.1:8090`에 bind한 뒤 DApp proxy를 자동으로 설정합니다.

이미 실행 중인 체인은 [Cosmos](docs/connect-cosmos-kr.md) 또는 [EVM](docs/connect-evm-kr.md) 연결 안내를 따르세요. 아래 reference node 수동 실행은 2B에서 안내한 깨끗한 셸을 사용하세요. 노드 시작 전에 `$CLAIRVEIL_HOME/config/config.toml`에서 로컬 웹 origin을 허용합니다.

```toml
# 기존 [rpc] 섹션의 cors_allowed_origins 값을 교체:
cors_allowed_origins = ["http://127.0.0.1:5173"]
```

Home을 다시 생성하는 **`make init` 이후**, `clairveild start` 이전에 수정하세요. 웹 포트를 바꾸면 허용 origin도 변경해야 합니다. 아래 REST 플래그 역시 CORS를 활성화하며, 공개 배포가 아닌 격리된 로컬 테스트 전용입니다. 서버 health 성공만으로 브라우저 CORS 접근이 보장되지는 않습니다.

로컬 Clairveil node:

```bash
# Clairveil Core repository root에서 실행:
export CLAIRVEIL_HOME=/tmp/clairveil-dapp-local
export CHAIN_ID=clairveil-local-2
make init
source "$CLAIRVEIL_HOME/clairveil.env"
# 계속하기 전에 위 [rpc] CORS 설정을 적용하세요.
clairveild start \
  --home "$CLAIRVEIL_HOME" \
  --minimum-gas-prices 0uclair \
  --api.enable \
  --api.enabled-unsafe-cors \
  --api.address tcp://127.0.0.1:1317
```

DApp:

```bash
cd /path/to/clairveil-samples
npm install
CLAIRVEIL_PROVER_PROXY_ENABLED=1 \
CLAIRVEIL_PROVER_URL=http://127.0.0.1:8080 \
CLAIRVEIL_COSMOS_DEPOSIT_PROVER_URL=http://127.0.0.1:8090 \
CLAIRVEIL_HOME=/tmp/clairveil-dapp-local CHAIN_ID=clairveil-local-2 npm start -- --host 127.0.0.1
```

이 수동 실행은 호환되는 transfer/withdraw prover와 canonical Cosmos deposit
prover가 각각 `8080`, `8090`에서 이미 실행 중이라고 가정합니다. 전체 loopback
stack을 build하고 실행하려면 `npm run start:local`을 권장합니다.

브라우저:

```text
http://127.0.0.1:5173
```

위 명령은 같은 컴퓨터의 loopback 테스트용입니다. 다른 기기나 공개 배포는 transport별 연결 가이드의 HTTPS endpoint 설정을 따르세요.

## Public node mode

Public/open node에 붙일 때:

```bash
CLAIRVEIL_DAPP_LOCAL_TEST_MODE=0 \
CLAIRVEIL_DAPP_PUBLIC_ORIGIN=https://app.example \
CLAIRVEIL_RPC=https://rpc.example \
CLAIRVEIL_REST=https://rest.example \
CLAIRVEIL_PROVER_URL=https://prover.example \
npm start
```

이 모드에서는 local signer, faucet, auditor test scalar/decode, local CLI deposit route가 비활성화됩니다. Wallet-driven send/deposit/transfer/withdraw/scan/decode는 브라우저 ClairveilJS가 계속 처리합니다.

## 최소 SDK 흐름

최소 SDK 사용 흐름은 DApp example이 아니라 ClairveilJS package의 `examples/minimal-keplr-flow.js`, `examples/minimal-metamask-flow.js`에 있습니다. DApp은 UI/chain profile/wallet flow 예제이고, SDK API 자체의 작은 사용 예제는 SDK repo가 소유합니다.

```text
connect wallet
-> derive privacy material
-> prepare deposit
-> scan notes
-> prepare transfer
-> wallet sign/broadcast
```

## 테스트

`.github/workflows/test.yml`은 PR과 `main` push에서 웹/SDK contract 검사 및 Go helper 테스트를 실행합니다. 고정된 SDK/Core commit을 samples 옆에 checkout합니다. 자동 검증 전용이며 웹 배포, 상시 체인 실행, 지갑 E2E 테스트는 수행하지 않습니다.

```bash
npm run check:dapp
npm run test:dapp
npm run check:clairveiljs
npm run test:clairveiljs
npm run check:clairveiljs:types
npm run test:release-contracts
```

`npm run verify:release`는 DApp static check, DApp/SDK integration test, type check, 필수 conformance fixture를 실행합니다. `test:release-contracts`는 SDK의 exact-source verifier를 호출해 17개 파일로 된 v0.3.1 lifecycle/wallet snapshot을 commit `0ff92839872de26b787a60d8e4d5822cc459855b`에 대조하고, 3개 파일로 된 Core v0.4.0 deposit-prover overlay를 commit `ca85b02708fdd75259d4d2ee2d671c21198cec69`을 직접 가리키는 annotated tag `v0.4.0`에 대조합니다. DApp은 어느 fixture source도 주입하거나 교체하지 않습니다. `npm run verify:release:integration`은 live local full flow와 payable EVM driver까지 요구하며 환경이 없으면 skip하지 않고 실패합니다. Required conformance suite에는 canonical deposit wire, expiry, replay, payload substitution, duplicate nullifier rejection이 포함됩니다.

Smoke test는 다음 boundary를 확인합니다.

- DApp이 `clairveiljs/browser-dapp` high-level API를 사용합니다.
- DApp/server가 low-level planner/prover payload builder를 직접 호출하지 않습니다.
- Server privacy preparation route가 없습니다.
- Local helper route는 local mode에서만 활성화됩니다.
