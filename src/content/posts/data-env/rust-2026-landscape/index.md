---
title: '2026년 Rust 정리: 왜 뜨는가, 어디에 쓰이는가, 언제 피해야 하는가'
published: 2026-12-05
draft: false
description: '2025~2026년 지표로 본 Rust의 위상, 성장의 세 가지 동력, 소유권 기반 안전성과 그 경계, 국내외 도입 사례와 반례, Python·JS 도구의 Rust화, 한계와 선택 기준, 채용 시장을 정리했다.'
series: '데이터 분석 환경'
seriesOrder: 10
tags: ['데이터 엔지니어링', 'Python']
---

[uv 글](/posts/uv-python-package-manager)에서 uv가 Rust로 만들어져 빠르다고 썼다. 요즘 쓰는 도구를 보면 uv만이 아니다. Ruff, Polars, Pydantic v2, Hugging Face tokenizers, Vite 8, Tailwind CSS v4가 모두 내부 엔진을 Rust로 바꿨다. 이 글은 2025~2026년 공개 자료를 바탕으로 Rust가 왜 이렇게 퍼졌는지, 실제로 무엇을 얻었는지, 그리고 어디서는 맞지 않는지를 정리한다.

수치는 공개 자료를 모은 조사 리포트를 기준으로 했다. 기업 공식 블로그 수치와 외부 분석·추정치는 성격이 다르므로 본문에서 구분해 적었고, 같은 지표라도 연도가 다르면 섞지 않았다.

## 1. 지표로 본 위상

Rust의 위상은 지표마다 다르게 보인다. 측정하는 대상이 다르기 때문이다.

| 지표 | 측정 대상 | Rust 수치 | 읽을 때 주의할 점 |
|---|---|---|---|
| TIOBE (2026) | 검색 관심도 | 7월 처음 10위(1.34%), 11월 11위(1.63%) | 사용자 수가 아니라 검색 신호. Go와 10위권을 다툰다 |
| Stack Overflow 설문 (2026) | 사용·선망 | 사용률 18.0%(12위), 선망도 67.4% | 선망도 1위는 2016~2025년 10년 연속. 2026년 상위 언어는 응답자 30명 미만 |
| GitHub Octoverse (2026) | 기여자·PR 활동 | Top 10 언어 중 성장률 1위(+162%) | 절대 규모는 TypeScript·Python·JavaScript가 압도적 |
| JetBrains (2025~2026) | 개발자 설문 | 최근 1년 사용자 약 227만 명, 그중 주력 사용자 약 71만 명 | 대부분 보조 언어로 쓴다 |
| State of Rust (2025) | Rust 커뮤니티 설문 | 조직 내 실질적 사용 48.8%(2023년 38.7%) | Rust에 우호적인 응답자 표본 |

요약하면 **쓰는 사람의 절대 수는 아직 작지만, 늘어나는 속도와 기업 침투 속도는 빠르다.**

흥미로운 점은 선망도가 83%(2024) → 72%(2025) → 67.4%(2026)로 내려오는 동안 사용률은 약 15%(2025) → 18.0%(2026)로 올랐다는 것이다. 열성 사용자 중심에서 일반 실무 조직으로 퍼지면서 학습 비용과 컴파일 대기를 체감하는 사람이 함께 늘었다고 보는 것이 자연스럽다. 기업에서 주로 쓰는 분야는 서버·백엔드(51.7%), 클라우드(25.3%), 분산 시스템(약 22%) 순이다.

## 2. 성장의 세 가지 동력

### 2.1 메모리 안전성 권고

Microsoft와 Google Chromium은 각각 **심각한 보안 취약점의 약 70%가 C/C++ 메모리 안전 결함**이라고 보고했다. 이 근거가 정책을 움직였다.

- 미국 NSA(2022)가 메모리 안전 언어의 예로 Rust를 명시했다.
- CISA·NSA·FBI 합동 문서(2023)와 백악관 ONCD(2024)가 신규 소프트웨어의 메모리 안전 언어 채택과 기존 C/C++ 제품의 전환 로드맵을 권고했다.
- EU 사이버 복원력법(CRA)이 2027년까지 단계적으로 의무화된다.
- 2025년 12월 Rust 컴파일러 툴체인 Ferrocene이 Rust 코어 라이브러리 일부에 대해 산업 기능안전 표준 IEC 61508 SIL 2 인증을 받아 자동차·의료·방산 분야 진입 발판이 생겼다.

주의할 점은 이것이 **권고와 로드맵 요구이지 C/C++ 금지는 아니라는 것**이다.

### 2.2 클라우드 비용

트래픽이 수백 배 늘어나는 서비스에서는 인터프리터나 무거운 런타임의 CPU·메모리 오버헤드가 곧 인프라 비용이다. 같은 일을 더 적은 서버로 하면 그만큼 돈과 전력을 아낀다. 뒤에 나오는 사례 대부분이 "빨라졌다"보다 "**CPU와 메모리가 줄었다**"를 성과로 내세우는 이유다.

### 2.3 AI 코딩 에이전트

예전에는 까다로운 컴파일러가 Rust의 단점이었다. AI 에이전트가 코드를 대량으로 만드는 지금은 오히려 장점으로 재평가된다. 동적 언어는 오류가 실행해야 드러나지만, Rust는 타입 검사와 보로우 체커가 실행 전에 **구체적인 컴파일 에러**를 돌려준다. 에이전트가 이 메시지를 보고 스스로 고치는 루프가 짧아진다. Octoverse 2026에서 성장률 상위였던 Rust·TypeScript·Python은 모두 머지된 PR의 40% 이상에서 AI 관여가 감지된 언어였다.

## 3. 기술적 강점과 안전성의 경계

### 3.1 GC 없는 메모리 안전성

시스템 언어에는 오래된 딜레마가 있었다.

| | C/C++ | Java·Go·Python | Rust |
|---|---|---|---|
| 메모리 관리 | 개발자가 직접 | 가비지 컬렉터(GC) | 컴파일러가 소유권 검사 |
| 성능·제어 | 최고 | GC 일시정지, 메모리 점유 | C/C++ 수준 |
| 메모리 안전성 | 개발자 규율에 의존 | 보장 | 보장(safe 코드 기준) |

Rust의 규칙은 세 가지다.

1. **소유권**: 모든 값은 소유자가 하나이고, 소유자가 스코프를 벗어나면 즉시 해제된다.
2. **빌림**: 불변 참조(`&T`)는 여러 개, 가변 참조(`&mut T`)는 하나만 동시에 존재할 수 있다.
3. **수명**: 참조는 가리키는 데이터보다 오래 살 수 없다.

![불변 참조 여러 개와 가변 참조 하나는 허용되지만, 불변 참조와 가변 참조가 동시에 있으면 컴파일 오류가 나는 빌림 규칙](./figures/fig-rust-borrow.svg)

이 규칙으로 use-after-free, 댕글링 포인터, 이중 해제 같은 결함을 컴파일 단계에서 막는다. GC가 없으니 GC 일시정지도 없어서, 커널·임베디드·프록시처럼 **지연 시간이 예측 가능해야 하는 곳**에서 강하다. 같은 규칙이 스레드에도 적용돼, 데이터 레이스가 생길 수 있는 코드는 `Send`/`Sync` 검사로 컴파일이 거부된다.

그 밖의 강점은 다음과 같다.

- **제로 코스트 추상화**: 이터레이터, 클로저, 제네릭을 써도 C/C++ 수준의 기계어가 나온다.
- **오류를 타입으로 표현**: null과 예외 대신 `Option<T>`, `Result<T, E>`를 쓰고, 처리하지 않은 오류 경로는 컴파일러가 잡는다.
- **통합 도구**: Cargo 하나로 의존성·빌드·테스트·문서화를 처리하고, rustfmt·Clippy·rust-analyzer가 기본으로 따라온다.

### 3.2 "Rust면 보안 버그가 없다"는 오해

Rust가 막는 것은 **메모리 안전 결함**이다. 그 경계를 정확히 알아야 한다.

- **unsafe가 있다.** 하드웨어 제어나 C 라이브러리 연동(FFI)을 위해 검사를 끄는 `unsafe` 블록이 있다. 2024년 Rust Foundation 분석에서 크레이트의 약 19%가 unsafe를 직접 썼다. 다만 안드로이드에서 unsafe 비중은 Rust 코드의 약 4%다. 핵심은 unsafe가 사라지는 것이 아니라 **감사할 곳이 4%로 좁혀진다**는 것이다.
- **논리 버그는 못 막는다.** SQL 인젝션, 인증·인가 오류, 데드락, 순환 참조(`Rc`/`Arc`)로 인한 메모리 누수는 Rust도 그대로 생긴다. 2024년 표준 라이브러리의 커맨드 인젝션 취약점(CVE-2024-24576)은 unsafe가 없는 코드에서 발생했다.
- **Rust 코드에서도 메모리 결함이 나온다.** Android 16의 Rust 이미지 디코더(CrabbyAVIF)에서 경계 검사 오류로 인한 메모리 안전 결함(CVE-2025-48530)이 나와 2025년 8월 보안 패치로 고쳐졌다.

### 3.3 C++보다 빠른가

아니다. Rust와 C++은 같은 LLVM 백엔드를 쓰므로 순수 연산 성능은 비슷하다. C++26도 초기화되지 않은 변수의 미정의 동작을 없애고 표준 컨테이너의 경계 검사를 강화하며 격차를 좁히고 있다(컴파일 타임 소유권 검사는 없다). **잘 돌아가는 C++ 코드를 속도 때문에 Rust로 다시 쓸 근거는 약하다.**

## 4. 도입 사례

사례를 관통하는 경험 법칙은 하나다. **전체를 한 번에 갈아엎는 재작성은 위험하고, 외부 입력을 다루는 고위험 모듈이나 측정된 병목만 골라 바꾼 경우는 효과가 분명했다.**

### 4.1 커널과 브라우저

- **리눅스 커널**: 2022년 6.1에 실험적으로 들어온 Rust가 2025년 12월 커널 메인테이너 서밋에서 실험 지위를 벗었다. 기존 C 코드(약 3,400만 줄)를 다시 쓰는 것이 아니라, Android Binder 드라이버, NVIDIA 오픈소스 GPU 드라이버(nova) 같은 **새 드라이버** 위주로 늘고 있다.
- **안드로이드**: 구글 보안 블로그(2025년 11월)에 따르면 약 500만 줄의 Rust가 운영 중이다. 새 네이티브 코드를 메모리 안전 언어로 쓰면서 전체 취약점 중 메모리 안전 취약점 비중이 76%(2019) → 24%(2024) → 20% 미만(2025)으로 떨어졌다. 개발 속도도 좋아져, Rust 변경은 C++보다 롤백률이 약 4배 낮고 코드 리뷰 시간이 25% 짧았다.
- **크로미움**: 외부 입력이 들어오는 PNG·JSON·웹 폰트 파서를 Rust로 바꿨다. FreeType을 대체한 폰트 엔진 Skrifa는 퍼징에서 버그 39건이 나왔지만 심각한 보안 취약점은 0건이었다.

### 4.2 클라우드와 백엔드

| 기업 | 바꾼 것 | 결과 | 주의할 점 |
|---|---|---|---|
| Cloudflare | NGINX(C+Lua) → 자체 프록시 Pingora | CPU 약 70%, 메모리 67% 절감 | 멀티프로세스 → 멀티스레드 재설계 효과가 섞여 있다. "Rust가 C보다 70% 빠르다"가 아니다 |
| AWS | 경량 가상화 Firecracker(Lambda·Fargate) | 125ms 미만 기동, 인스턴스당 5MiB 미만 오버헤드 | |
| Discord | Read States 서비스 Go → Rust | GC로 인한 주기적 지연 스파이크 소멸 | 거대한 인메모리 캐시를 GC가 2분마다 훑는 구조가 원인이었다 |
| Figma | 실시간 협업 서버의 동기화 엔진만 | 직렬화 10배 이상 | 비동기 네트워크 처리는 Node.js에 남겼다 |
| Dropbox | 스토리지 핵심 컴포넌트 일부, 동기화 엔진 | 꼬리 지연 3~5배 개선 | 스토리지 대부분은 Go로 유지 |
| Grab | 카운터 서비스 Go → Rust | 인프라 비용 70% 절감 | **P99 지연은 Go와 비슷하거나 조금 나빴다** |

Grab 사례가 특히 중요하다. Grab은 "Rust가 Go보다 무조건 빠르다"는 통념을 기각하고, **트래픽이 충분히 커서 자원 절감이 계산될 때만 전환하라**는 기준을 내놓았다. Go 대비 Rust의 이점은 평균 속도가 아니라 꼬리 지연 안정성과 자원 효율이다.

### 4.3 AI 에이전트로 옮긴 대형 재작성

2026년에는 AI 코딩 에이전트로 수십만 줄을 Rust로 옮기는 시도가 잇따랐다. 세 사례 모두 기존 테스트를 기준으로 삼았지만, **무엇을 정답으로 두고 얼마나 오래 검증했는지**가 달랐다.

| | Anthropic (Python → Rust) | GitHub Copilot 런타임 (TS → Rust) | Bun (Zig → Rust) |
|---|---|---|---|
| 규모·기간 | 핵심 요청 경로 초안 약 1주, 검증 약 5개월 | Rust 80만 줄 이상, 약 14.5주, PR 128개로 부품 단위 교체 | 약 50개 병렬 에이전트 워크플로, 토큰 비용 약 $165,000 |
| 성과 | 요청당 CPU 약 70% 감소, 첫 토큰 응답 중앙값 약 20% 단축 | 1턴 실행 5.25초 → 292ms | 전체 테스트 통과, 일부 메모리 누수 해결 |
| 검증과 뒷말 | 기존 Python 서비스를 정답 오라클로 두고 섀도우 트래픽 대조 | 기존 TS 버전과 나란히 돌리며 점진 교체 | TypeScript 테스트 스위트가 기준. 자체 감사에서 unsafe 블록 13,365개, safe API 안의 미정의 동작 이슈 제기. 머지 후 약 3개월 뒤 첫 스테이블(1.4) |

Anthropic 사례에서 통합 테스트 98%를 통과했을 때 실제 트래픽 일치율은 24%에 불과했다. 이식 과정에서 테스트의 단언문이 약해졌고, 이모지 JSON 이스케이프 같은 작은 차이가 실제 트래픽에서 커졌다. 섀도우 트래픽을 몇 달 대조한 끝에 99.6%까지 올렸다. 결론은 "AI가 Rust를 공짜로 짜 준다"가 아니라 "**코드 생성보다 프로덕션 검증이 병목**"이라는 것이다.

### 4.4 국내 사례

국내에서는 Java/Spring 백엔드를 통째로 바꾸기보다 주변 도구와 특정 모듈에 Rust를 쓰는 경우가 많다. 기술 블로그로 확인되는 사례는 다음과 같다.

| 기업 | 적용 영역 | 결과 |
|---|---|---|
| 토스 | 로그 수집 Logstash(JVM) → Vector(Rust) | Logstash 파이프라인이 260GB 이상 쓰던 메모리가, 로그가 3배 이상 늘어난 뒤에도 Vector에서 약 23GB |
| 우아한형제들 | 배달시간예측팀 집계 코드 Pandas → Polars | 지역별 배달예상시간 평균 연산 24.3초 → 5.87초, parquet 읽기 33.9초 → 4.55초 |

## 5. 보이지 않는 곳의 Rust화

직접 Rust를 쓰지 않아도 이미 Rust 위에서 일하고 있을 가능성이 크다. Python과 JavaScript는 사용자 쪽 언어로 남고, 그 아래의 파싱·번들링·의존성 해결·데이터프레임 연산을 Rust가 맡는 구조다.

### 5.1 Python과 데이터

| 도구 | 바뀐 것 | 효과 |
|---|---|---|
| uv | pip·venv·pyenv·Poetry를 대체 | pip 대비 10~100배. 2026년 3월 월간 다운로드에서 Poetry 추월 |
| Ruff | Flake8·Black 대체 린터·포매터 | 10~100배 |
| Polars | Rust + Apache Arrow 데이터프레임 | 10GB TPC-H에서 pandas 2.2 대비 15~25배, 피크 메모리 30~60% 적음 |
| Pydantic v2 | 검증 코어를 Rust로 재작성 | v1보다 수 배 이상 |
| tokenizers, safetensors | Hugging Face 토크나이저와 가중치 포맷 | 토크나이저 가속, pickle의 원격 코드 실행 위험 제거 |
| DataFusion | Rust SQL 쿼리 엔진 | InfluxDB 3, delta-rs, dbt Fusion 등의 엔진 |

PyPI에 올라오는 새 네이티브 확장의 4분의 1~3분의 1이 C/C++ 대신 Rust로 작성된다는 분석도 있다. Rust 함수를 Python에서 부르게 해 주는 PyO3와 휠 빌드 도구 Maturin이 표준 경로가 됐다. 2026년 3월에는 OpenAI가 uv·Ruff를 만든 Astral 인수를 발표했다.

균형을 위해 덧붙이면, pandas 3.0도 PyArrow 문자열 타입과 Copy-on-Write로 약점을 많이 보완했고, Polars의 기본 `collect()`는 인메모리 처리라서 메모리보다 큰 데이터는 스트리밍 모드를 따로 써야 한다.

### 5.2 프론트엔드 빌드

- **Vite 8**(2026년 3월): 개발은 esbuild(Go), 배포는 Rollup(JS)으로 나뉘던 구조를 Rust 번들러 Rolldown과 컴파일러·린터 Oxc로 통합했다. Linear는 프로덕션 빌드가 46초에서 6초로 줄었다. 6월에는 Cloudflare가 Vite 개발사 VoidZero를 인수했다.
- **Next.js 16**: Rust 번들러 Turbopack이 기본이 됐다.
- **Tailwind CSS v4**: Rust 엔진 Oxide와 Lightning CSS로 풀 빌드가 3.5~5배 빨라졌다. 대신 최신 브라우저 전용이다.
- **린터·포매터**: Biome, Oxlint가 ESLint·Prettier를 대체하고 있다.

### 5.3 GUI

Rust에는 공식 GUI 프레임워크가 없어 용도별로 나뉜다.

| 프레임워크 | 방식 | 맞는 용도 |
|---|---|---|
| Tauri 2 | OS WebView + Rust 백엔드 | Electron 대체. 바이너리 10MB 미만 |
| Slint | 자체 마크업과 네이티브 렌더러 | 데스크톱부터 임베디드까지 |
| egui | 즉시 모드 | 내부 도구, 디버그 UI, 시각화 |
| Iced, Dioxus, GPUI | Elm식 / React식 / GPU 직접 렌더링 | 아직 1.0 이전 |

## 6. 한계

### 6.1 개발 현장의 불편

1. **학습 곡선**: 소유권과 빌림에 2~4주, 수명을 자연스럽게 다루는 데 몇 달이 걸린다는 것이 일반적인 경험이다. 2025 State of Rust에서도 "언어가 너무 복잡해진다"는 우려가 41.6%였다.
2. **컴파일 시간**: State of Rust에서 4년 연속 생산성 불만 1위다. 한 전환 회고에서는 같은 서비스의 Docker 빌드가 Go 8초, Rust 3분 이상이었다. `target/` 폴더의 디스크 점유도 크다.
3. **Async Rust**: `Pin`, `'static` 바운드, `Send` 전파, Tokio 워커 스레드를 막는 실수가 흔하다. 특히 Future는 드롭되면 `.await` 지점에서 바로 취소되는데, `tokio::select!` 안에서 취소에 안전하지 않은 작업(`write_all` 등)이 중간에 끊기면 데이터가 조용히 유실될 수 있다.
4. **순환 구조**: 부모-자식 양방향 링크, 게임 엔티티 상호작용처럼 소유권 트리와 맞지 않는 구조는 `Rc<RefCell<T>>`, 아레나 인덱스, ECS 같은 우회 설계가 필요하다. 요구사항이 자주 바뀌는 프로토타입에서는 이 비용이 크다.
5. **언어 경계 비용**: Python·JS와 작은 데이터를 자주 주고받으면 경계 직렬화 비용이 연산 이득을 먹는다. 안정된 ABI가 없고 바이너리가 커지는 것도 제약이다.

### 6.2 Rust를 고르지 않은 사례

- **TypeScript 7.0**: TypeScript 컴파일러를 네이티브로 옮기면서 Rust가 아니라 **Go**를 골랐다. 기존 컴파일러는 순환 참조 AST와 GC에 크게 의존하는데, Rust로 옮기려면 구조를 다시 설계해야 한다. Go는 기존 구조와 거의 1:1로 옮길 수 있었고, 컴파일 시간을 약 10배 줄였다.
- **Prisma ORM v7**: 원래 Rust 바이너리였던 쿼리 엔진을 **걷어내고** TypeScript + 작은 WebAssembly로 바꿨다. JS↔Rust 경계의 직렬화 비용이 사라지면서 쿼리가 Prisma 측 벤치마크로 약 3배 빨라졌고 번들은 약 14MB에서 1.6MB로 줄었다.
- **LogLog Games**: 3년간 Rust로 게임을 만든 인디 스튜디오가 Rust를 떠났다. 게임 개발은 임시 코드를 빨리 짜고 실행 중 수치를 바꿔 보는 반복이 핵심인데, Rust는 그때마다 구조 변경을 요구하고 핫 리로딩 생태계가 부족했다.

세 사례 모두 Rust의 문제라기보다 **문제와 도구가 맞지 않은 경우**다.

### 6.3 언제 쓰고 언제 피하는가

| 상황 | 선택 | 이유 |
|---|---|---|
| 커널, 드라이버, 임베디드, 외부 입력 파서 | Rust | GC를 쓸 수 없고, 메모리 안전성이 곧 보안 |
| 대규모 프록시·스토리지·실시간 서버 | Rust | 꼬리 지연 안정성과 자원 절감 |
| Python·JS 도구의 CPU 병목 코어 | Rust 코어 + Python/JS API | PyO3 등으로 10배 이상 가속. 단, 병목이 측정됐을 때 |
| 일반 웹 CRUD, MVP, 소규모 팀 | Go, TypeScript, Python, Java | 병목은 DB·네트워크 I/O. 개발·채용 속도가 더 중요 |
| GC 기반 대형 코드의 빠른 네이티브 이식 | Go | 구조를 그대로 옮길 수 있다(TypeScript 7.0) |
| 언어 경계를 자주 넘는 작은 호출 | TypeScript, WASM | 직렬화 비용과 배포 복잡도(Prisma v7) |
| 딥러닝 학습·연구, 실험적 게임 | Python(PyTorch), C#·C++ | 생태계와 핫 리로딩 |

## 7. 채용 시장

한 줄로 요약하면 **보상은 최상위권이고 수요도 늘지만, 공고 수 자체는 작고 시니어에 쏠려 있다.**

- **인력 풀 착시**: 최근 1년 사용자는 약 227만 명이지만 주력으로 쓰는 사람은 약 71만 명이고, 프로덕션 경력 2년 이상으로 좁히면 수만 명대로 줄어든다는 채용 분석이 있다. 그래서 채용 기간이 일반 직군보다 길고, 기업들은 기존 C++·Python 인력을 사내에서 재교육하기도 한다.
- **보상**: JetBrains 2026 보고서에서 Go와 함께 최고 연봉 언어 최상단이다. 미국 Glassdoor 평균은 약 $145K(2025년 6월)이고, 채용 리포트 기준 시니어 시스템 직군은 그보다 높다.
- **수요처**: 블록체인·Web3가 여전히 크지만, 클라우드 인프라, AI 추론·데이터 도구, 규제 산업, 자동차·임베디드로 넓어지고 있다. 시장이 시스템 트랙(커널, 임베디드, unsafe 경계)과 애플리케이션 트랙(Tokio·Axum 웹, AI 서빙)으로 나뉘는 흐름이다.

국내는 공신력 있는 언어별 공고·연봉 통계가 확인되지 않는다. 채용의 중심은 여전히 Java/Spring과 Python이고, Rust를 주력으로 뽑는 곳은 AI 반도체·시스템 소프트웨어 기업, 일부 블록체인·보안 기업, 대형 플랫폼의 소수 인프라 팀 정도다. 신입 대상 Rust 전업 공고는 드물다.

그래서 현실적인 전략은 둘이다.

1. **주력 언어 + Rust**: 주력 생태계의 병목을 푸는 도구로 Rust를 더한다. Python 개발자라면 PyO3와 Polars, 프론트엔드라면 SWC/Oxc 플러그인과 WASM·Tauri, 백엔드라면 Vector나 고성능 프록시 쪽이다.
2. **글로벌 원격**: Rust 생태계는 오픈소스 기여와 공개 코드가 출신보다 강하게 평가받는다. 경력이 쌓이면 해외 원격 포지션을 노릴 수 있다.

## 정리

1. Rust는 사용자 수로는 아직 주류 언어보다 작지만, 성장 속도와 기업 침투 속도가 빠르다. 동력은 메모리 안전성 권고, 클라우드 비용, AI 에이전트와의 궁합이다.
2. 강점은 **GC 없이 컴파일 타임에 메모리 안전성을 보장**하는 것이다. 다만 unsafe, 논리 버그, 표준 라이브러리 결함은 별도로 검증해야 하고, C++보다 본질적으로 빠른 것도 아니다.
3. 성공한 도입은 대부분 **측정된 병목이나 고위험 모듈만 골라 바꾼** 경우다. Go 대비 이점은 평균 속도보다 꼬리 지연과 자원 효율이다(Grab).
4. AI로 대규모 이식을 할 때 병목은 코드 생성이 아니라 **기존 시스템을 정답으로 둔 검증**이다.
5. Python·JS 사용자도 uv, Ruff, Polars, Vite 8을 통해 이미 Rust의 덕을 보고 있다.
6. CRUD 웹, MVP, GC 의존 코드의 빠른 이식, 잦은 언어 경계 호출, 실험적 게임에는 맞지 않는다(TypeScript 7.0, Prisma v7, LogLog Games).
7. 채용은 보상이 높지만 시니어 위주이고 국내 공고는 적다. 주력 언어에 Rust를 더하는 방향이 현실적이다.

## 참고자료

- [Stack Overflow Developer Survey](https://survey.stackoverflow.co/)
- [Google — Rust in Android: move fast and fix things](https://blog.google/security/rust-in-android-move-fast-fix-things/)
- [Cloudflare — How we built Pingora, the proxy that connects Cloudflare to the Internet](https://blog.cloudflare.com/how-we-built-pingora-the-proxy-that-connects-cloudflare-to-the-internet/)
- [Discord — Why Discord is switching from Go to Rust](https://discord.com/blog/why-discord-is-switching-from-go-to-rust)
- [Rust Blog — 2025 State of Rust Survey Results](https://blog.rust-lang.org/2026/03/02/2025-State-Of-Rust-Survey-results)
- [LWN — The end of the kernel Rust experiment](https://lwn.net/Articles/1049831/)
- [Ferrous Systems — Ferrocene libcore 인증](https://ferrous-systems.com/blog/ferrocene-libcore-news-release/)
- [Grab — Counter Service: How we rewrote it in Rust](https://engineering.grab.com/counter-service-how-we-rewrote-it-in-rust)
- [GitHub — Migrating the GitHub Copilot runtime to Rust, using Copilot](https://github.blog/ai-and-ml/migrating-the-github-copilot-runtime-to-rust-using-copilot/)
- [Bun — Bun in Rust](https://bun.com/blog/bun-in-rust)
- [Prisma — Prisma ORM without Rust: Latest Performance Benchmarks](https://www.prisma.io/blog/prisma-orm-without-rust-latest-performance-benchmarks)
- [Vite 8 발표](https://vite.dev/blog/announcing-vite8)
- [OpenAI to acquire Astral](https://openai.com/index/openai-to-acquire-astral)
- [토스 — 대규모 로그 처리도 OK! Elasticsearch 클러스터 개선기](https://toss.tech/article/slash23-data)
- [우아한형제들 — Polars로 데이터 처리를 더 빠르고 가볍게](https://techblog.woowahan.com/18632/)
- [Microsoft — A 10x Faster TypeScript](https://devblogs.microsoft.com/typescript/typescript-native-port/)
- [LogLog Games — Leaving Rust gamedev after 3 years](https://loglog.games/blog/leaving-rust-gamedev/)
- [Firecracker](https://firecracker-microvm.github.io/)
- [uv 공식 문서](https://docs.astral.sh/uv/)
- [Polars](https://pola.rs/)
