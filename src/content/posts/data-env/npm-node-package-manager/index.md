---
title: 'npm 정리: package.json, node_modules, 잠금 파일, npx'
published: 2026-12-15
draft: false
description: 'Node.js 패키지 관리자 npm의 레지스트리와 CLI, package.json과 package-lock.json의 역할, dependencies와 devDependencies, 버전 범위(^, ~), npm install과 npm ci의 차이, scripts와 npx, 전역 설치, 점검 명령, 공급망 보안을 uv와 비교하며 직접 실행한 출력과 함께 정리했다.'
series: '데이터 분석 환경'
seriesOrder: 12
tags: ['데이터 엔지니어링']
---

데이터 분석을 하면서 JavaScript를 직접 쓸 일은 많지 않다. 그런데 npm은 생각보다 자주 만난다. 이 블로그(Astro)를 빌드할 때, Claude Code나 Gemini CLI 같은 명령줄 도구를 설치할 때, Observable이나 D3로 시각화를 만들 때 모두 `npm install`부터 친다. 이 글은 npm이 무엇이고, 폴더에 생기는 `package.json`, `package-lock.json`, `node_modules`가 각각 무슨 역할인지, 자주 쓰는 명령을 정리한다. 파이썬의 [uv](/posts/uv-python-package-manager)와 하는 일이 거의 같아서, 대응되는 부분은 나란히 적었다.

출력은 macOS에서 Node.js 26.15, npm 11.21로 실행한 결과다. 패키지 버전과 시간은 실행 시점과 PC에 따라 다르다.

## 1. npm이란

**npm(Node Package Manager)은 Node.js의 패키지 관리자**다. 이름 하나가 세 가지를 함께 가리킨다.

| 이름 | 무엇인가 | 파이썬에서 대응되는 것 |
|---|---|---|
| npm 레지스트리 | 패키지를 올리고 받는 공개 저장소(`registry.npmjs.org`) | PyPI |
| npm CLI | 패키지를 설치·관리하는 명령줄 프로그램 | pip, uv |
| npmjs.com | 레지스트리를 검색하는 웹사이트 | pypi.org |

Node.js는 브라우저 밖에서 JavaScript를 실행하는 런타임이고, npm CLI는 Node.js를 설치하면 함께 따라온다. 그래서 npm 버전은 Node 버전에 묶여 있다.

```bash
node -v
npm -v
```

```text
v26.15.0
11.21.3
```

Node 버전을 여러 개 오가야 하면 nvm, fnm, Volta 같은 버전 관리자를 쓴다. 파이썬에서 pyenv나 `uv python`이 하는 일이다.

## 2. 프로젝트 만들기

### 2.1 `npm init`과 `package.json`

npm에서 "프로젝트"는 **`package.json`이 있는 폴더**다. `npm init -y`는 기본값으로 이 파일을 만든다.

```bash
mkdir npmdemo && cd npmdemo
npm init -y
```

```json
{
  "name": "npmdemo",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "type": "commonjs"
}
```

`package.json`은 uv의 `pyproject.toml`에 해당한다. 프로젝트 이름과 버전, 필요한 패키지 목록, 실행 명령(`scripts`)을 적는다. 남에게 배포하지 않는 분석·사이트 프로젝트라면 `name`, `version`, `main`, `license`는 거의 신경 쓸 일이 없다.

`"type": "commonjs"`는 `.js` 파일을 어떤 모듈 방식으로 읽을지 정한다. `commonjs`면 `require()`, `module`이면 `import` 문을 쓴다. 이 블로그의 `package.json`은 `"type": "module"`이다.

### 2.2 `npm install`

패키지는 `npm install`(줄여서 `npm i`)로 넣는다. 날짜 처리 라이브러리 dayjs를 설치해 보자.

```bash
npm install dayjs
```

```text
added 1 package, and audited 2 packages in 364ms

found 0 vulnerabilities
```

명령 하나에 세 가지가 바뀐다.

1. `package.json`의 `dependencies`에 `"dayjs": "^1.11.23"`이 추가된다.
2. `node_modules/dayjs/`에 실제 코드가 내려받아진다.
3. `package-lock.json`이 만들어지거나 갱신된다.

`audited`와 `found 0 vulnerabilities`는 설치하면서 알려진 취약점 목록과 대조한 결과다(6절).

### 2.3 dependencies와 devDependencies

개발할 때만 필요한 도구는 `-D`(`--save-dev`)를 붙여 따로 적는다. 코드 정리 도구 Prettier가 그런 예다.

```bash
npm install -D prettier
```

```json
  "dependencies": {
    "dayjs": "^1.11.23"
  },
  "devDependencies": {
    "prettier": "^3.10.3"
  }
```

| 구분 | 넣는 것 | 예 | uv에서 |
|---|---|---|---|
| `dependencies` | 프로그램이 실행될 때 필요한 것 | dayjs, axios, d3 | `uv add` |
| `devDependencies` | 개발·빌드·검사할 때만 필요한 것 | prettier, eslint, typescript | `uv add --dev` |

`npm install --omit=dev`로 설치하면 `devDependencies`는 건너뛴다. 서버에 배포할 때 용량을 줄이는 용도다. 반대로 정적 사이트처럼 **빌드 결과물만 배포하는** 프로젝트에서는 구분이 그리 중요하지 않다. 이 블로그도 Astro를 `dependencies`에 두었다.

### 2.4 `node_modules`

`node_modules`는 설치된 패키지가 실제로 놓이는 폴더다. 파이썬 가상환경의 `.venv/lib/.../site-packages`와 같은 자리인데, 차이가 둘 있다.

- **프로젝트 폴더 안에 항상 따로 생긴다.** 활성화(activate) 같은 단계가 없다. Node는 코드에서 `require("dayjs")`를 만나면 현재 폴더부터 위로 올라가며 `node_modules/dayjs`를 찾는다.
- **간접 의존성까지 모두 들어온다.** HTTP 요청 라이브러리 axios 하나를 설치해 보면 알 수 있다.

```bash
npm install axios
```

```text
added 26 packages, and audited 29 packages in 606ms
```

패키지 하나를 요청했는데 26개가 들어왔다. `npm ls`는 직접 설치한 것만, `npm ls --all`은 전체 트리를 보여 준다.

```text
npmdemo@1.0.0
+-- axios@1.22.0
| +-- follow-redirects@1.16.3
| +-- form-data@4.0.7
| | +-- asynckit@0.4.0
| | +-- combined-stream@1.0.8
| | | `-- delayed-stream@1.0.0
| | +-- es-set-tostringtag@2.1.0
| | | +-- es-errors@1.3.0
| | | +-- get-intrinsic@1.3.0
| | | | +-- call-bind-apply-helpers@1.0.2
| | | | | +-- es-errors@1.3.0 deduped
...
```

`deduped`는 같은 버전이 이미 위쪽에 있어서 한 번만 설치했다는 뜻이다. npm은 가능한 한 패키지를 `node_modules` 바로 아래로 끌어올려(hoisting) 중복을 줄인다. 그래서 트리는 깊어도 `node_modules`의 폴더 목록은 평평하다.

어떤 패키지가 왜 들어왔는지는 `npm explain`으로 거꾸로 따라간다.

```bash
npm explain mime-types
```

```text
mime-types@2.1.35
node_modules/mime-types
  mime-types@"^2.1.35" from form-data@4.0.7
  node_modules/form-data
    form-data@"^4.0.6" from axios@1.22.0
    node_modules/axios
      axios@"^1.22.0" from the root project
```

JavaScript 패키지는 작게 쪼개져 있는 경우가 많아서 이런 트리가 금방 커진다. 이 블로그는 `package.json`에 적은 패키지가 49개인데, `package-lock.json`에 기록된 패키지는 755개, `node_modules`는 729MB다. `node_modules`는 언제든 다시 만들 수 있으니 **Git에 올리지 않는다**(`.gitignore`에 넣는다).

## 3. 버전 범위와 잠금 파일

### 3.1 `^`와 `~`

`package.json`에 적힌 `"^1.11.23"`은 정확한 버전이 아니라 **허용 범위**다. npm 패키지 버전은 `주.부.수(MAJOR.MINOR.PATCH)` 형식의 시맨틱 버저닝(semver)을 따른다. 주 버전이 바뀌면 호환이 깨질 수 있고, 부 버전은 기능 추가, 수 버전은 버그 수정이라는 약속이다.

| 표기 | 뜻 | `1.11.23`에 적용하면 |
|---|---|---|
| `1.11.23` | 정확히 이 버전 | 1.11.23만 |
| `~1.11.23` | 수 버전만 올림 | 1.11.23 이상 1.12.0 미만 |
| `^1.11.23` | 주 버전만 고정 | 1.11.23 이상 2.0.0 미만 |
| `*` 또는 `latest` | 아무 버전 | 쓰지 않는다 |

![버전 축 위에서 1.11.23은 한 점, ~1.11.23은 1.12.0 직전까지, ^1.11.23은 2.0.0 직전까지 허용하는 범위](./figures/fig-npm-semver.svg)

`npm install`은 기본으로 `^`를 붙인다. 주의할 것은 **주 버전이 0일 때**다. `0.x`는 아직 안정되지 않은 단계로 보기 때문에 `^0.4.0`은 0.4.0 이상 **0.5.0 미만**이다. 부 버전이 바뀌어도 호환이 깨질 수 있다고 보는 것이다.

### 3.2 `package-lock.json`

범위만 적어 두면 오늘 설치한 사람과 석 달 뒤 설치한 사람이 다른 버전을 받는다. 그래서 npm은 **실제로 설치한 정확한 버전**을 `package-lock.json`에 적는다.

```json
"node_modules/dayjs": {
  "version": "1.11.23",
  "resolved": "https://registry.npmjs.org/dayjs/-/dayjs-1.11.23.tgz",
  "integrity": "sha512-QDTCU0M0MxR3...",
  "license": "MIT"
},
```

| 항목 | 뜻 |
|---|---|
| `version` | 설치된 정확한 버전 |
| `resolved` | 내려받은 주소 |
| `integrity` | 파일의 해시. 받은 파일이 기록과 다르면 설치를 멈춘다 |
| `dev` | `devDependencies`로만 쓰이는 패키지면 `true` |

간접 의존성 26개도 모두 이렇게 적힌다. 관계는 uv와 똑같다.

| | 허용 범위 | 정확한 버전 |
|---|---|---|
| npm | `package.json` | `package-lock.json` |
| uv | `pyproject.toml` | `uv.lock` |

`package.json`과 `package-lock.json`은 **둘 다 Git에 올린다.** 잠금 파일을 지우고 다시 만드는 습관은 버전 고정을 버리는 것과 같다. 충돌이 나면 `package.json`을 정리한 뒤 `npm install`로 다시 쓰게 한다.

### 3.3 `npm install`과 `npm ci`

남이 만든 프로젝트를 받아서 환경을 만들 때는 명령이 둘 있다.

| | `npm install` | `npm ci` |
|---|---|---|
| 기준 | `package.json`(범위 안에서 잠금 파일을 따름) | `package-lock.json`만 |
| 잠금 파일 | 필요하면 고친다 | 절대 고치지 않는다 |
| 두 파일이 안 맞으면 | 맞춰서 잠금 파일을 갱신 | 오류를 내고 멈춘다 |
| `node_modules` | 있는 것을 고쳐 쓴다 | 지우고 처음부터 설치 |
| 쓰는 곳 | 개발 중 패키지 추가·변경 | 배포, CI, 처음 받은 프로젝트 |

`ci`는 clean install의 줄임이다. `package.json`에만 패키지를 추가하고 잠금 파일은 그대로 두면 이렇게 멈춘다.

```text
npm error code EUSAGE
npm error
npm error `npm ci` can only install packages when your package.json and package-lock.json or npm-shrinkwrap.json are in sync. Please update your lock file with `npm install` before continuing.
npm error
npm error Missing: commander@14.0.3 from lock file
```

배포 환경에서 "잠금 파일에 없는 것이 설치되는" 일을 막는 게 목적이다. 이 블로그를 GitHub Pages에 올리는 워크플로도 `npm ci`로 설치한 뒤 빌드한다. uv에서 `uv sync --locked`가 하는 일이다.

## 4. scripts와 npx

### 4.1 `npm run`

`package.json`의 `scripts`에는 자주 치는 명령에 이름을 붙여 둔다. 이 블로그의 `scripts`는 이렇다.

```json
"scripts": {
  "dev": "astro dev",
  "build": "astro build",
  "postbuild": "pagefind --site dist",
  "preview": "astro preview",
  "format": "prettier --write ."
}
```

`npm run dev`로 개발 서버를, `npm run build`로 사이트를 만든다. 몇 가지 규칙이 있다.

- **`node_modules/.bin`이 경로에 잡힌다.** `astro`, `prettier`는 전역 설치하지 않았지만 scripts 안에서는 이름만으로 실행된다. 패키지가 실행 파일을 제공하면 설치할 때 `node_modules/.bin`에 연결이 생기기 때문이다.
- **`pre`, `post` 접두사**가 붙은 이름은 앞뒤로 자동 실행된다. 위에서 `npm run build`를 치면 빌드가 끝난 뒤 `postbuild`가 이어서 검색 색인(Pagefind)을 만든다.
- `start`, `test` 등 몇 개는 `run` 없이 `npm start`, `npm test`로도 부를 수 있다.

예제 프로젝트에서 확인해 보자. `npm pkg set`은 `package.json`을 직접 열지 않고 값을 고치는 명령이다.

```js
// index.js
const dayjs = require("dayjs");
console.log("오늘:", dayjs().format("YYYY-MM-DD"));
console.log("30일 뒤:", dayjs().add(30, "day").format("YYYY-MM-DD"));
```

```bash
npm pkg set scripts.start="node index.js" scripts.prestart="echo 시작 전 점검"
npm start
```

```text
> npmdemo@1.0.0 prestart
> echo 시작 전 점검

시작 전 점검

> npmdemo@1.0.0 start
> node index.js

오늘: 2026-12-15
30일 뒤: 2027-01-14
```

인자 없이 `npm run`만 치면 등록된 scripts 목록이 나온다. 처음 받은 프로젝트에서 무엇을 실행해야 할지 모를 때 먼저 쳐 볼 명령이다.

### 4.2 `npx`

`npx`는 **패키지의 실행 파일을 바로 실행**한다. 찾는 순서가 있다.

1. 현재 프로젝트의 `node_modules/.bin`에 있으면 그것을 쓴다.
2. 없으면 레지스트리에서 받아 임시 캐시에 두고 실행한다(설치할지 먼저 묻는다).

```bash
npx prettier --version
```

```text
3.10.3
```

이 프로젝트에는 Prettier가 설치되어 있으니 1번 경우다. 프로젝트 밖에서 `npx create-astro@latest`처럼 치면 2번 경우가 되어, 전역 설치 없이 한 번 쓰고 끝난다. 파이썬의 `uvx`와 같은 역할이다.

2번은 **처음 보는 코드를 내려받아 바로 실행**하는 것이다. 패키지 이름을 한 글자만 틀려도 다른 사람이 올린 패키지가 실행될 수 있으니, 공식 문서에 적힌 이름을 그대로 쓴다. 자동화에서 원치 않는 다운로드를 막으려면 `npx --no-install`을 쓴다. 이 블로그의 배포 워크플로도 `npx --no-install astro build`로 프로젝트에 설치된 Astro만 실행한다.

## 5. 전역 설치

`-g`(`--global`)를 붙이면 프로젝트가 아니라 **시스템 전체**에 설치한다. 어느 폴더에서나 치는 명령줄 도구가 대상이다.

```bash
npm install -g @anthropic-ai/claude-code
npm ls -g --depth=0
```

```text
/opt/homebrew/lib
+-- @anthropic-ai/claude-code@2.1.337
+-- @google/gemini-cli@0.59.0
+-- nodemon@3.1.9
+-- npm-check-updates@18.0.0
+-- npm@11.21.3
`-- pnpm@10.10.0
```

전역 설치 위치는 `npm config get prefix`로 확인한다. Homebrew로 Node를 깔면 `/opt/homebrew`, 공식 설치 파일이면 `/usr/local`이다. 공식 설치 파일로 깐 경우 이 폴더가 관리자 소유라 `npm install -g`가 `EACCES` 권한 오류를 낸다. 이때 `sudo`로 밀어붙이지 말고 nvm 같은 버전 관리자로 Node를 다시 깔거나 prefix를 홈 폴더로 바꾼다. `sudo npm install`은 패키지의 설치 스크립트까지 관리자 권한으로 돌린다(6.2절).

원칙은 간단하다.

| 대상 | 설치 방법 |
|---|---|
| 프로젝트 코드가 `require`/`import` 하는 것 | 프로젝트에 (`npm install`) |
| 프로젝트 빌드·검사 도구(astro, prettier, eslint) | 프로젝트에 (`npm install -D`), 실행은 scripts나 npx |
| 어디서나 쓰는 명령줄 도구(claude, gemini) | 전역 (`npm install -g`) |

빌드 도구를 전역으로 깔면 사람마다 버전이 달라진다. 프로젝트에 넣어야 잠금 파일로 버전이 고정된다.

## 6. 점검과 업데이트

### 6.1 오래된 패키지 찾기

`npm outdated`는 설치된 버전과 새 버전을 비교한다. dayjs를 일부러 옛 버전으로 깔아 보자.

```bash
npm install dayjs@1.11.10
npm outdated
```

```text
Package  Current   Wanted   Latest  Location            Depended by
dayjs    1.11.10  1.11.23  1.11.23  node_modules/dayjs  npmdemo
```

| 열 | 뜻 |
|---|---|
| Current | 지금 설치된 버전 |
| Wanted | `package.json`의 범위 안에서 가장 높은 버전 |
| Latest | 레지스트리의 최신 버전(범위 밖일 수 있다) |

`npm update`는 **Wanted까지만** 올린다. 범위를 벗어난 주 버전 업그레이드는 하지 않는다.

```bash
npm update dayjs
npm ls dayjs
```

```text
npmdemo@1.0.0
`-- dayjs@1.11.23
```

`node_modules`와 잠금 파일은 1.11.23이 됐지만 `package.json`에는 여전히 `"^1.11.10"`이 남아 있다. 범위 안의 업데이트라 고칠 필요가 없기 때문이다. Latest가 2.0.0처럼 주 버전이 다르면 `npm install dayjs@latest`로 명시해서 올리고, 변경 내역을 읽은 뒤 코드를 확인한다. 여러 패키지의 범위를 한꺼번에 최신으로 올리는 `npm-check-updates`(`ncu`) 같은 도구도 있다.

### 6.2 보안: audit과 설치 스크립트

설치 때 나온 `found 0 vulnerabilities`는 `npm audit`의 결과다. 레지스트리에 신고된 취약점 목록과 잠금 파일의 버전을 대조한다. 취약점이 있으면 `npm audit fix`가 범위 안에서 고친 버전으로 올린다. `--force`를 붙이면 주 버전까지 올려 코드가 깨질 수 있으니, 개발 도구에만 해당하는 경고인지 먼저 본다.

audit은 **이미 알려진** 문제만 잡는다. npm에서 더 조심할 것은 패키지가 설치되는 순간 실행되는 코드다. 패키지는 `package.json`에 `preinstall`, `postinstall` 스크립트를 둘 수 있고, npm은 설치할 때 이를 그대로 실행한다. 2025년 9월에는 인기 패키지 관리자 계정이 탈취되어 악성 버전이 올라온 사건과, 설치 스크립트로 토큰을 훔쳐 다른 패키지로 퍼지는 웜(Shai-Hulud)이 연달아 있었다. 간접 의존성이 수백 개인 생태계라 한 곳이 뚫리면 넓게 번진다.

분석가 입장에서 할 수 있는 일은 이 정도다.

- `npm ci`로 잠금 파일에 기록된 버전만 설치한다. 새 버전이 몰래 섞이지 않는다.
- 새 패키지는 이름을 확인하고 넣는다. 비슷한 이름의 가짜 패키지(typosquatting)가 흔하다.
- 설치 스크립트가 필요 없는 상황이면 `npm install --ignore-scripts`를 쓴다.
- `sudo`로 설치하지 않는다.

## 7. 다른 패키지 관리자

npm 레지스트리를 쓰는 CLI는 npm만이 아니다. 같은 `package.json`을 읽고, 잠금 파일만 각자 다르다.

| 도구 | 잠금 파일 | 특징 |
|---|---|---|
| npm | `package-lock.json` | Node에 기본 포함 |
| pnpm | `pnpm-lock.yaml` | 패키지를 전역 저장소에 한 번만 두고 링크해 용량과 시간을 아낀다. v10부터 의존성의 설치 스크립트를 기본으로 막는다 |
| Yarn | `yarn.lock` | npm보다 먼저 잠금 파일과 병렬 설치를 도입했다 |
| Bun | `bun.lock` | 런타임까지 겸하는 도구. 설치가 매우 빠르다 |

한 프로젝트에는 **한 가지만** 쓴다. 잠금 파일이 두 개 생기면 누가 어떤 버전을 쓰는지 알 수 없게 된다. 프로젝트 루트에 어떤 잠금 파일이 있는지 보고 그 도구를 따르면 된다. 이 블로그의 배포 워크플로도 `yarn.lock`이 있으면 Yarn, 없으면 npm을 쓰도록 잠금 파일로 판단한다.

## 8. uv와 비교

| 하는 일 | npm | uv |
|---|---|---|
| 프로젝트 만들기 | `npm init -y` | `uv init` |
| 설정 파일 | `package.json` | `pyproject.toml` |
| 잠금 파일 | `package-lock.json` | `uv.lock` |
| 패키지 추가 | `npm install 이름` | `uv add 이름` |
| 개발용 추가 | `npm install -D 이름` | `uv add --dev 이름` |
| 제거 | `npm uninstall 이름` | `uv remove 이름` |
| 잠금대로 설치 | `npm ci` | `uv sync --locked` |
| 설치 위치 | `node_modules/` | `.venv/` |
| 명령 실행 | `npm run 이름` | `uv run 명령` |
| 설치 없이 도구 실행 | `npx 도구` | `uvx 도구` |
| 런타임 버전 관리 | 별도 도구(nvm, fnm, Volta) | `uv python` |
| 다운로드 캐시 | `~/.npm` | `~/.cache/uv` |

가장 큰 차이는 두 가지다. npm은 **가상환경을 활성화하는 단계가 없고** 폴더마다 `node_modules`가 생긴다. 그리고 **런타임(Node) 버전은 npm이 관리하지 않는다.**

## 정리

1. `package.json`은 허용 범위, `package-lock.json`은 정확한 버전이다. **둘 다 Git에 올리고 `node_modules`는 올리지 않는다.**
2. 개발 중에는 `npm install`, 받은 프로젝트나 배포·CI에서는 `npm ci`. `ci`는 잠금 파일과 어긋나면 멈춘다.
3. `^1.2.3`은 2.0.0 미만, `~1.2.3`은 1.3.0 미만까지 허용한다. 주 버전이 0이면 `^`도 부 버전을 고정한다.
4. 빌드·검사 도구는 프로젝트에 `-D`로 넣고 `npm run`이나 `npx`로 실행한다. 전역 설치는 어디서나 쓰는 명령줄 도구에만 쓴다.
5. 처음 받은 프로젝트는 `npm run`으로 scripts 목록부터 본다. 업데이트는 `npm outdated` → `npm update`, 주 버전은 따로 올린다.
6. 설치 스크립트가 실행된다는 점을 기억하고, 이름 확인·`npm ci`·`sudo` 금지를 지킨다.

## 참고자료

- [npm Docs](https://docs.npmjs.com/)
- [npm Docs - package.json](https://docs.npmjs.com/cli/configuring-npm/package-json)
- [npm Docs - package-lock.json](https://docs.npmjs.com/cli/configuring-npm/package-lock-json)
- [npm Docs - npm ci](https://docs.npmjs.com/cli/commands/npm-ci)
- [npm Docs - npx](https://docs.npmjs.com/cli/commands/npx)
- [Semantic Versioning 2.0.0](https://semver.org/)
- [node-semver - Ranges](https://github.com/npm/node-semver#ranges)
